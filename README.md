# Employee Payroll

Employee management and payroll calculation application, built as a technical assessment.

> **Status:** Stage 1, solution setup. No employee or payroll functionality is implemented yet.

## Technology

- **Backend:** ASP.NET Core Web API (.NET 10), C#
- **Frontend:** React, TypeScript (strict mode), Vite
- **Tests:** xUnit

SQL Server with Entity Framework Core and FluentValidation are planned, and will be added in the stages that first use them.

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

## Repository layout

```
src/                        Backend projects
tests/                      Backend unit tests
employee-payroll-client/    React frontend
ai-usage/                   AI prompts and a log of AI-assisted work
Directory.Build.props       Build settings shared by all .NET projects
global.json                 Pins the .NET 10 SDK
```

## Getting started

Prerequisites: .NET SDK 10.0.405 or a later 10.0 SDK, and Node.js 24 (the version used in development).

### Backend

From the repository root:

```
dotnet build
dotnet test
dotnet run --project src/EmployeePayroll.API --launch-profile http
```

Swagger UI is available in Development at <http://localhost:5085/swagger>.

For HTTPS, use `--launch-profile https`. You may need to trust the development certificate first with `dotnet dev-certs https --trust`.

### Frontend

```
cd employee-payroll-client
npm install
npm run dev
```

The development server prints its address, by default <http://localhost:5173>. Use `npm run build` for a production build and `npm run lint` to lint.

## Known limitations

- There are no unit tests yet, because there is no logic to test.
- The frontend is a placeholder page and does not call the API.
