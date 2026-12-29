# Employee Payroll

Employee management and payroll calculation application, built as a technical assessment.

> **Status:** Stage 3. The employee domain model, validation, application service and SQL Server persistence are implemented. API endpoints, payroll and the UI are not implemented yet.

## Technology

- **Backend:** ASP.NET Core Web API (.NET 10), C#, Entity Framework Core, FluentValidation
- **Database:** SQL Server
- **Frontend:** React, TypeScript (strict mode), Vite
- **Tests:** xUnit

## Architecture

The backend follows Clean Architecture: dependencies point inward, towards the domain.

```
API ──────────► Application ──► Domain
 │                   ▲             ▲
 └─► Infrastructure ─┴─────────────┘
```

| Project | Responsibility | References |
|---|---|---|
| `EmployeePayroll.Domain` | Entities, enums and business rules. No packages or framework dependencies. | None |
| `EmployeePayroll.Application` | Use cases, DTOs, validation, and the interfaces Infrastructure implements. | Domain |
| `EmployeePayroll.Infrastructure` | Persistence and other external concerns. | Application, Domain |
| `EmployeePayroll.API` | HTTP endpoints, middleware and application startup. | Application, Infrastructure |
| `EmployeePayroll.UnitTests` | Isolated tests of business logic and validation. | Application, Domain |

The API references Infrastructure only to register its services at startup. Controllers depend on Application.

Each layer registers its own services through an extension method (`AddApplication`, `AddInfrastructure`) called from `Program.cs`.

### Validation and business rules

- **Request validation** (Application) checks each field and reports every invalid field at once. Create and update share one set of rules.
- **Domain invariants** (`Employee`) are a final safeguard. The constructor and `Update` run the same checks, so an employee cannot be created in or changed to an invalid state.
- **Email uniqueness** is checked by `EmployeeService` through `IEmployeeRepository`, because it depends on stored data and not on the request alone. An update ignores the employee's own record.
- **The current date** comes from .NET's `TimeProvider`, so tests can use a fixed date.

Use cases are plain service methods. MediatR or CQRS would add indirection without a clear benefit at this size.

### Persistence

- `EmployeeRepository` implements the Application layer's `IEmployeeRepository`, so nothing outside Infrastructure depends on EF Core apart from its design-time package in the API project.
- A **unique index** on the normalized email covers the case the service check cannot: two simultaneous requests with the same email. Infrastructure translates that database error into the same `DuplicateEmailException` the service throws.
- Column lengths and salary precision come from constants on `Employee`, so the database and the validation rules cannot drift apart.
- Repository behaviour was checked against a real SQL Server and not EF Core's in-memory provider, which does not enforce unique indexes. That check is not part of the automated tests.

## Repository layout

```
src/                        Backend projects
tests/                      Backend unit tests
employee-payroll-client/    React frontend
ai-usage/                   AI prompts and a log of AI-assisted work
Directory.Build.props       Build settings shared by all .NET projects
global.json                 Pins the .NET 10 SDK
dotnet-tools.json           Pins the EF Core command-line tool
```

## Getting started

Prerequisites: .NET SDK 10.0.405 or a later 10.0 SDK, SQL Server, and Node.js 24 (the version used in development).

### Backend

From the repository root:

```
dotnet build
dotnet test
dotnet run --project src/EmployeePayroll.API --launch-profile http
```

Swagger UI is available in Development at <http://localhost:5085/swagger>.

For HTTPS, use `--launch-profile https`. You may need to trust the development certificate first with `dotnet dev-certs https --trust`.

### Database

In Development, starting the API creates the database, applies pending migrations and, if there are no employees, adds six samples.

The development connection string in `src/EmployeePayroll.API/appsettings.Development.json` uses Windows Authentication with a local instance named `SQLEXPRESS`. It contains no credentials. To use another server, set an environment variable, for example in PowerShell:

```
$env:ConnectionStrings__EmployeePayroll = "Server=localhost;Database=EmployeePayrollDb;Trusted_Connection=True;TrustServerCertificate=True;"
```

Other environments have no default: the API does not start without this variable, and it does not migrate or seed the database. Never commit a connection string that contains a password.

To manage migrations by hand, from the repository root:

```
dotnet tool restore
dotnet ef database update --project src/EmployeePayroll.Infrastructure --startup-project src/EmployeePayroll.API
```

### Frontend

```
cd employee-payroll-client
npm install
npm run dev
```

The development server prints its address, by default <http://localhost:5173>. Use `npm run build` for a production build and `npm run lint` to lint.

## Assumptions

The assessment does not specify these points:

- Job title and department are limited to 100 characters, and email to 254.
- Salaries have at most two decimal places and 18 digits in total. Extra decimals are rejected, not rounded, but trailing zeros such as `1000.500` are accepted.
- Emails are trimmed and lowercased before they are stored or compared, so uniqueness ignores case.
- An email needs one `@`, no inner spaces and a dot in the domain. This is a practical check, not proof that the address exists.
- A hire date is "in the future" relative to the server's local date.
- Deleting an employee is permanent. The `Inactive` status is for employees who leave but whose record should be kept.
- Lists return 10 employees per page by default and 100 at most.

## Known limitations

- Employee use cases are not reachable through the API yet, because there are no controllers.
- If two people edit the same employee at once, the last save wins.
- Case-insensitive search relies on the database's default collation being case-insensitive.
- The frontend is a placeholder page and does not call the API.
