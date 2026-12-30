# Employee Payroll

Employee management and payroll calculation application, built as a technical assessment.

> **Status:** Stage 5. Employee management and payslips are available through the REST API. The UI is not implemented yet.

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
| `EmployeePayroll.Domain` | Entities, business rules and the payroll calculation. No packages or framework dependencies. | None |
| `EmployeePayroll.Application` | Use cases, DTOs, validation, and the interfaces Infrastructure implements. | Domain |
| `EmployeePayroll.Infrastructure` | Persistence and loading the payroll configuration. | Application, Domain |
| `EmployeePayroll.API` | HTTP endpoints, middleware and application startup. | Application, Infrastructure |
| `EmployeePayroll.UnitTests` | Isolated tests of business logic and validation. | Application, Domain |
| `EmployeePayroll.IntegrationTests` | Tests of the running API with a real SQL Server database. | API |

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
- Repository behaviour was checked against a real SQL Server and not EF Core's in-memory provider, which does not enforce unique indexes. The integration tests do the same.

### API and error handling

- Controllers only translate between HTTP and `IEmployeeService`. They contain no business rules and no `try/catch`.
- `ApiExceptionHandler` turns the Application layer's exceptions into responses. Every error uses the Problem Details format (RFC 7807).
- Malformed JSON and validation errors return the same response, with camelCase field names. A problem with the body as a whole has an empty field name.
- Unexpected errors return a generic 500 in every environment. The full exception is only logged on the server, and the response's `traceId` identifies the request.

### Payroll

```
gross            = base salary + allowances
income tax       = each part of gross × the rate of the bracket it falls in
social insurance = min(base salary, cap) × rate
net              = gross − income tax − social insurance − other deductions
```

- `PayslipCalculator` (Domain) is a pure function: the same amounts and rules always give the same payslip.
- **Brackets** include their upper limit. With a limit of 5,000, a gross of exactly 5,000 is taxed entirely in that bracket, and only the amount above it gets the next rate.
- **Rounding** is to two decimals, with midpoints away from zero (0.125 becomes 0.13). Total tax and total insurance are each rounded once, not per bracket. Net is calculated from the rounded values, so the payslip always adds up.
- `PayslipService` (Application) decides whether an employee can be paid for the month.
- To add a **deduction type**, put its rule in `PayrollPolicy` and its calculation in `PayslipCalculator`, add the amount to `Payslip` and `PayslipResponse`, and read its settings in `PayrollOptions` and `PayrollSettingsLoader`. Controllers and the database do not change. Another fixed monthly deduction needs only an `OtherDeductions` entry in the configuration.

## Repository layout

```
src/                        Backend projects
tests/                      Backend unit and integration tests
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
dotnet run --project src/EmployeePayroll.API --launch-profile http
```

Swagger UI is available in Development at <http://localhost:5085/swagger>.

For HTTPS, use `--launch-profile https`. You may need to trust the development certificate first with `dotnet dev-certs https --trust`.

### Tests

Unit tests need only the .NET SDK. They never connect to a database:

```
dotnet test tests/EmployeePayroll.UnitTests
```

Integration tests **require SQL Server**, by default the local `SQLEXPRESS` instance with Windows Authentication, and permission to create databases:

```
dotnet test tests/EmployeePayroll.IntegrationTests
```

`dotnet test` without a path runs both. To use another server, set `INTEGRATION_TESTS_CONNECTION_STRING`. Any database named in it is ignored.

Each run creates its own databases, named `EmployeePayrollDb_Tests_<random id>`, and drops only those. It never uses `EmployeePayrollDb`.

**Leftover test databases.** If a run is interrupted, its database may remain. The main database's name is printed when the run starts, and the next run lists any test databases it finds without changing them. To remove one:

1. Make sure no integration tests are running.
2. List the test databases:

   ```
   sqlcmd -S .\SQLEXPRESS -E -C -Q "SELECT name, create_date FROM sys.databases WHERE name LIKE 'EmployeePayrollDb[_]Tests[_]%'"
   ```

3. Drop one by its exact name, and check that the name contains `_Tests_`:

   ```
   sqlcmd -S .\SQLEXPRESS -E -C -Q "DROP DATABASE [EmployeePayrollDb_Tests_<random id>]"
   ```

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

### Payroll configuration

The `Payroll` section in `src/EmployeePayroll.API/appsettings.Development.json` holds the tax brackets, insurance, allowances and other deductions. **The values are illustrative, not official tax or insurance rates.**

| Setting | Meaning |
|---|---|
| `TaxBrackets` | In increasing order. Each has a `Rate` and an inclusive `UpTo` limit, except the last, which has no limit. The first starts at zero, and each other bracket starts where the previous one ends. |
| `SocialInsurance:Rate` | Share of the base salary. |
| `SocialInsurance:MaxInsurableSalary` | Optional. The highest base salary that insurance is charged on. For no cap, leave the setting out: a blank value is rejected. |
| `Allowances`, `OtherDeductions` | Optional lists of `Name` and monthly `Amount`, applied to every employee. |

Rates are fractions: `0.10` means 10%.

The API does not start if a value is missing, invalid or misspelled, and the error message gives the reason. Other environments have no default values and must provide their own, for example as environment variables:

```
Payroll__TaxBrackets__0__UpTo=5000
Payroll__TaxBrackets__0__Rate=0
Payroll__TaxBrackets__1__Rate=0.10
Payroll__SocialInsurance__Rate=0.10
```

Define the whole `Payroll` section in one place. .NET merges lists from several sources item by item, which can leave unwanted brackets behind.

### CORS

Browser apps can call the API only from the origins listed in `Cors:AllowedOrigins`. Development allows `http://localhost:5173`, and other environments allow none by default. To add an origin, set `Cors__AllowedOrigins__0`, `Cors__AllowedOrigins__1` and so on. The API does not start if an origin is `*`.

### Frontend

```
cd employee-payroll-client
npm install
npm run dev
```

The development server prints its address, by default <http://localhost:5173>. Use `npm run build` for a production build and `npm run lint` to lint.

## API

| Endpoint | Success | Errors |
|---|---|---|
| `GET /api/employees` | 200 | 400 |
| `GET /api/employees/{id}` | 200 | 404 |
| `POST /api/employees` | 201 with a `Location` header | 400, 409 |
| `PUT /api/employees/{id}` | 200 | 400, 404, 409 |
| `DELETE /api/employees/{id}` | 204 | 404 |
| `GET /api/employees/{id}/payslip?month=2026-03` | 200 | 400, 404, 409 |
| `GET /health` | 200 | 503 if the database is unreachable |

The list accepts `search` (part of the name), `department` (exact), `status`, `page` and `pageSize`, for example `/api/employees?search=mona&status=Active&page=1&pageSize=10`.

A payslip request returns 409 if the employee is inactive, was hired after that month, or has deductions larger than the gross salary.

Swagger documents the employee and payslip endpoints. `/health` returns plain text and is not listed there.

## Assumptions

The assessment does not specify these points:

- Job title and department are limited to 100 characters, and email to 254.
- Salaries have at most two decimal places and 18 digits in total. Extra decimals are rejected, not rounded, but trailing zeros such as `1000.500` are accepted.
- Emails are trimmed and lowercased before they are stored or compared, so uniqueness ignores case.
- An email needs one `@`, no inner spaces and a dot in the domain. This is a practical check, not proof that the address exists.
- A hire date is "in the future" relative to the server's local date.
- Deleting an employee is permanent. The `Inactive` status is for employees who leave but whose record should be kept.
- Lists return 10 employees per page by default and 100 at most.
- Tax brackets and rates, the insurance rate and cap, and the allowance and deduction amounts are sample values.
- Allowances and other deductions are the same fixed monthly amounts for every employee.
- Income tax is charged on the full gross salary. Social insurance does not reduce the taxable amount.
- The insurance cap limits the salary that insurance is charged on, not the contribution itself.
- An inactive employee gets no payslip for any month, because the date they became inactive is not stored.
- A payslip can be requested for the current month and earlier, back to the month of hire. The current month depends on the server's local date.
- An employee hired during a month is paid for the full month.
- All amounts are in one currency.

## Known limitations

- The API has no authentication, so anyone who can reach it can read and change employee data.
- Swagger shows required request fields as nullable, because the API accepts a missing value in order to report it clearly. The field descriptions state the rules.
- If two people edit the same employee at once, the last save wins.
- Payslips are not stored, and salaries, statuses and rates have no history. A payslip for a past month uses today's values, so it can change.
- Case-insensitive search relies on the database's default collation being case-insensitive.
- The frontend accepts salaries up to 9,999,999,999,999.99. JavaScript numbers cannot hold larger amounts exactly to the cent. The API and database accept up to 9,999,999,999,999,999.99.
