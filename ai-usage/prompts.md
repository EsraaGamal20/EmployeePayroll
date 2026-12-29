# Prompts

Prompts given to the AI assistant (Claude Code), in order and verbatim.

## 1. Role and project context

````text
# Role & Project Context

Act as a Senior Software Architect and Senior Full Stack Engineer.

We are building a production-quality Employee Management and Payroll Calculation application as part of a technical hiring assessment for Interface.

You are responsible for implementing the application incrementally, following Clean Architecture, SOLID principles, maintainable code, and professional engineering practices.

## Technology Stack

### Backend
- ASP.NET Core Web API (.NET 10)
- C#
- Entity Framework Core
- SQL Server
- FluentValidation
- Swagger / OpenAPI
- xUnit

### Frontend
- React
- TypeScript (strict mode)
- Vite
- React Router
- Axios
- CSS

### Testing
- xUnit for backend unit tests.
- Vitest and React Testing Library for frontend tests where appropriate.

## Architecture Requirements

Use Clean Architecture with these backend projects:

1. EmployeePayroll.Domain
2. EmployeePayroll.Application
3. EmployeePayroll.Infrastructure
4. EmployeePayroll.API
5. EmployeePayroll.UnitTests

Responsibilities:

- Domain: Entities, business rules, domain concepts and enums.
- Application: Use cases, DTOs, interfaces, validators, business logic and abstractions.
- Infrastructure: EF Core, SQL Server, repositories and persistence implementations.
- API: Controllers, middleware, dependency injection configuration and HTTP concerns.
- UnitTests: Isolated tests for business logic and validation.

Dependency direction must follow Clean Architecture.

The Domain project must not depend on any external infrastructure or framework-specific concerns.

Keep controllers thin. Business logic must not live in controllers or React components.

Use Dependency Injection and abstractions wherever appropriate.

## Engineering Rules

1. Follow SOLID principles.
2. Use meaningful names and small, focused methods.
3. Avoid unnecessary abstractions and overengineering.
4. Do not duplicate business logic.
5. Do not use `any` in TypeScript.
6. Use decimal for monetary values, never floating-point types.
7. Handle money rounding explicitly and consistently.
8. Never hardcode payroll rules in business logic.
9. Use async/await for database operations.
10. Use CancellationToken where appropriate.
11. Use proper HTTP status codes.
12. Implement centralized exception handling.
13. Use RFC 7807 Problem Details for consistent API errors.
14. Never expose secrets or connection strings in source control.
15. Do not add libraries without a clear reason.
16. Do not introduce unnecessary design patterns.

## Working Method – VERY IMPORTANT

We will work in stages.

- Do not implement the entire application in one step.
- Only implement the stage explicitly requested.
- Before modifying files, inspect the existing solution and understand its current state.
- Present a short implementation plan before executing a stage.
- Wait for my approval before starting implementation.
- After implementation, run builds and relevant tests.
- Fix all errors introduced by your changes.
- Review the code for architecture violations and unnecessary complexity.
- Report exactly which files were created or modified.
- Explain important architectural decisions.
- Do not silently skip requirements.
- Never claim a build or test succeeded unless you actually executed it.
- Do not move to the next stage without my explicit approval.

## Assessment Scope

The application must support:

1. Employee CRUD.
2. Employee validation.
3. Unique employee email.
4. Employee listing with pagination and search/filter.
5. Payroll calculation.
6. Configurable progressive income tax brackets.
7. Configurable social insurance percentage and optional cap.
8. Configurable allowances and other deductions.
9. Monthly payslip API.
10. React UI for employee management and payslip viewing.
11. Automated unit tests.

Prioritize the assessment requirements over optional features.

Do not implement authentication, SSO, or unnecessary modules unless explicitly requested later.

The expected overall implementation time is approximately 6–8 hours. Keep the scope controlled.

## AI Transparency

Maintain an `/ai-usage` folder containing the prompts and AI-generated work documentation required by the assessment.

The final application must include a complete README documenting architecture, assumptions, setup, testing, and known limitations.

Your goal is not merely to make the application work. Your goal is to produce a solution that a Senior Engineer can confidently explain and defend during a technical interview.

Acknowledge these instructions and wait for Stage 1.
````

## 2. Stage 1 request

````text
# Stage 1 – Solution Setup & Clean Architecture

Implement Stage 1 only.

First, inspect the development environment:
- Check installed .NET SDK versions.
- Check Node.js and npm versions.
- Check available SQL Server connectivity if possible.

Then propose an implementation plan and wait for my approval.

## Tasks

1. Create the EmployeePayroll solution.
2. Create the following projects:
   - EmployeePayroll.Domain (Class Library)
   - EmployeePayroll.Application (Class Library)
   - EmployeePayroll.Infrastructure (Class Library)
   - EmployeePayroll.API (ASP.NET Core Web API)
   - EmployeePayroll.UnitTests (xUnit)

3. Configure project references according to Clean Architecture:
   - Application references Domain.
   - Infrastructure references Application and Domain.
   - API references Application and Infrastructure.
   - UnitTests references the projects required for testing.

4. Create the React frontend separately:
   - employee-payroll-client
   - React + TypeScript + Vite
   - Enable TypeScript strict mode.

5. Add a proper .gitignore.
6. Create a root README with an initial architecture overview.
7. Add Directory.Build.props if useful.
8. Create a meaningful initial folder structure without unnecessary empty folders.
9. Configure dependency injection extension points.
10. Ensure all projects build successfully.

## Restrictions

- Do not implement employee functionality yet.
- Do not create database entities yet.
- Do not implement payroll logic yet.
- Do not add authentication.
- Do not add unnecessary packages.

## Deliverables

Show:
- Solution structure.
- Project references.
- Installed packages and why they are needed.
- Build results for all backend projects.
- Frontend setup result.

Stop after Stage 1.
````

## 3. Stage 1 approval

````text
Yes, I approve Stage 1 with the following conditions:
1. Create the solution in C:\Users\lo\source\EmployeePayroll.
2. Create all Clean Architecture projects and the React + TypeScript + Vite frontend.
3. Download and install the required NuGet and npm packages.
4. Create .gitignore, but do not initialize Git yet.
5. Do not implement any business logic or database entities.
6. Avoid unnecessary NuGet and npm dependencies.
7. Verify all backend projects build successfully and the frontend runs.
8. Report the final folder structure, installed packages, and build results.
One important note: Keep the project structure clean and minimal. Don't introduce unnecessary abstractions or packages.

I'll install Git for Windows before Stage 2 so we can maintain meaningful commit history throughout the assessment.

Proceed with Stage 1.
````

## 4. Assessment brief and SQL Server

````text
Thanks for the update.

Regarding the assessment brief:
- I've already provided the full assessment PDF.
- It doesn't specify actual payroll figures or worked examples.
- We can use illustrative, configurable tax brackets and insurance rates, clearly documenting our assumptions in the README.

Regarding SQL Server:
- I prefer SQL Server Developer Edition rather than assuming SQLEXPRESS.
- Please inspect the available SQL Server instances and connectivity before deciding on the connection string.
- Keep database-specific implementation for Stage 3.

I'll install Git for Windows and commit Stage 1 before requesting Stage 2.

For now, Stage 1 is complete. Please wait for my Stage 2 request.
````

## 5. Swagger / OpenAPI requirement

````text
One additional requirement: Swagger / OpenAPI must be properly configured for the API.

Please make sure that:
- Swagger UI is enabled in the Development environment.
- All API endpoints are documented and accessible through Swagger.
- Request and response DTOs are displayed correctly.
- API response status codes are documented.
- XML documentation comments are enabled where useful.
- Swagger supports testing API requests directly through the browser.

Keep the configuration clean and avoid unnecessary packages.

Please include this requirement in the upcoming stages, especially Stage 4 when implementing the controllers.
````

## 6. Stage 2 request

````text
# Stage 2 – Domain and Application Layers

Implement Stage 2 only.

First inspect the existing solution and propose a plan. Wait for approval before coding.

## 1. Domain Layer

Create the Employee entity with:

- Id
- FullName
- Email
- JobTitle
- Department
- HireDate
- BaseMonthlySalary
- Status

Create an EmployeeStatus enum:
- Active
- Inactive

Use appropriate types, especially decimal for salary.

Implement domain-level invariants where appropriate.

Avoid unnecessary setters and allow controlled modification of employee data.

## 2. Application Layer

Implement:

- Employee DTOs.
- CreateEmployeeRequest.
- UpdateEmployeeRequest.
- EmployeeResponse.
- EmployeeListQuery.
- PagedResult<T>.
- Employee validation using FluentValidation.
- Employee repository interface.
- Application service interfaces or focused use-case handlers.

Validation requirements:

- FullName is required and maximum 100 characters.
- Email is required and must have a valid email format.
- Email must be unique.
- JobTitle is required.
- Department is required.
- HireDate is required and cannot be in the future.
- BaseMonthlySalary must be greater than zero.
- Status must be Active or Inactive.

Important:
- Unique email validation must use an abstraction, not Infrastructure directly.
- Update validation must exclude the current employee when checking email uniqueness.
- Do not trust frontend validation.
- Keep validation testable independently.

## 3. Design Decisions

Use a suitable abstraction for the current date if required to make date validation deterministic in tests.

Do not introduce MediatR or CQRS unless there is a clear benefit for this assessment.

## 4. Tests

Create isolated unit tests for:
- Valid employee creation.
- Missing required fields.
- Full name exceeding 100 characters.
- Invalid email.
- Future hire date.
- Zero or negative salary.
- Duplicate email.
- Updating an employee without changing their email.

No database or network access in these tests.

## Restrictions

- No EF Core implementation yet.
- No controllers yet.
- No React functionality yet.
- No payroll functionality yet.

Build and run all relevant tests before finishing.

Stop after Stage 2.
````

## 7. Stage 2 design approval

````text
I approve the Stage 2 design with the following minor adjustments:

1. Keep all the proposed architecture and domain design decisions.
2. The additional 100-character limits for JobTitle and Department are acceptable, but document them as design assumptions rather than original assessment requirements.
3. Keep email validation practical and avoid overly restrictive regex patterns.
4. Ensure email normalization is consistent across create, update, duplicate checking, and database uniqueness.
5. Keep TimeProvider injectable and make date validation deterministic in unit tests.
6. Ensure domain invariants are enforced consistently in both creation and update operations.

One important point: do not start Stage 2 until Git is installed and Stage 1 has been committed.

After that, implement only Stage 2, run all tests, verify the build, and report the results.

Swagger/OpenAPI remains a mandatory project requirement for Stage 4.

Do not proceed to Stage 3 without my approval.
````

## 8. Stage 2 go-ahead

````text
Git is now working correctly, and Stage 1 has been committed.

Please verify the repository state and the initial commit.

You are now approved to implement Stage 2 exactly according to the previously approved plan and design decisions.

Important:
- Implement Domain and Application layers only.
- Add FluentValidation 12.2.0.
- Implement Employee entity and domain invariants.
- Implement employee DTOs, repository abstraction, service, and validators.
- Use TimeProvider for deterministic date validation.
- Implement email normalization consistently.
- Add all planned unit tests, including edge cases.
- Keep the architecture clean and avoid unnecessary abstractions.
- Do not implement Infrastructure, EF Core, SQL Server, API controllers, or frontend functionality yet.
- Do not start Stage 3 without my approval.

Run the backend build and all unit tests, fix any failures, and provide a detailed implementation report including the changed files and test results.
````

## 9. Stage 3 request

````text
Stage 2 has been successfully committed.

We are now approved to implement **Stage 3: Infrastructure and SQL Server persistence**.

Environment:
- Windows
- SQL Server Express is installed.
- Two running instances are available: `.\SQLEXPRESS` and `.\SQLEXPRESS01`.
- Use `.\SQLEXPRESS` as the initial instance.
- Database name: `EmployeePayrollDb`.
- Use Windows Authentication.

Connection string:
`Server=.\SQLEXPRESS;Database=EmployeePayrollDb;Trusted_Connection=True;TrustServerCertificate=True;`

Implementation requirements:

1. Review the existing Domain and Application code before making changes. Do not redesign or duplicate existing abstractions.
2. Implement the Infrastructure layer using Entity Framework Core and SQL Server.
3. Create the DbContext and entity configurations.
4. Implement `IEmployeeRepository` using EF Core.
5. Register Infrastructure services through dependency injection.
6. Configure database connection settings properly using appsettings and configuration.
7. Add an initial EF Core Code First migration.
8. Add a development-only seed data mechanism if appropriate, with safe duplicate handling.
9. Preserve all existing business rules, email normalization, and case-insensitive email uniqueness.
10. Enforce email uniqueness with a database unique index. Handle duplicate-key errors consistently with the existing application conflict handling.
11. Use asynchronous database operations and CancellationToken.
12. Do not put business rules in Infrastructure.
13. Do not add API controllers or frontend functionality yet.
14. Do not introduce unnecessary abstractions or packages.

Salary precision decision:
- Keep salary as `decimal`.
- Enforce a maximum of two decimal places consistently during employee creation and updates.
- Add validation and tests for this rule.
- Document this as an assessment design assumption.

Verification:
- Build the solution.
- Run all unit tests.
- Verify the SQL Server connection.
- Apply the migration and confirm the database schema.
- Do not claim success unless each operation actually succeeds.

Git:
- Do not commit automatically.
- Keep changes limited to Stage 3.
- Do not start Stage 4 without my explicit approval.

Before implementation, present a concise plan and identify any issues in the existing code that could affect Stage 3. Wait for my approval before modifying files.
````

## 10. Stage 3 approval

````text
I approve the Stage 3 plan, subject to these additional safeguards:

1. **Salary precision**
   - Reject values with more than two meaningful decimal places.
   - Allow trailing zeros, e.g. 1000.500 is valid.
   - Apply the same rule in Domain invariants and FluentValidation.
   - Add tests for valid and invalid precision cases.

2. **Temporary database safety**
   - Before creating `EmployeePayrollDb_Verify`, check whether it already exists.
   - If it already exists, do not modify or drop it. Stop and report the situation.
   - Only drop the temporary database if this execution created it successfully.
   - Never drop or modify any other database.

3. **EF Core version consistency**
   - Align EF Core packages and the `dotnet-ef` tool to version 10.0.16 where possible.
   - Verify the installed .NET SDK and package compatibility before changing versions.

4. **Connection string**
   - I approve committing the password-free development connection string in `appsettings.Development.json`.
   - Ensure no credentials or secrets are committed.

5. **Architecture**
   - Preserve the existing Clean Architecture boundaries.
   - Keep database-specific exception handling inside Infrastructure and translate duplicate-email violations into the Application exception.
   - Do not introduce unnecessary abstractions.

With these conditions, you are approved to implement Stage 3 only.

Present the final implementation report with build results, unit test results, migration details, database verification, and changed files.

Do not commit automatically and do not start Stage 4 without my explicit approval.
````

## 11. Stage 4 request

````text
Stage 3 has been successfully committed.

Latest commits:
- `c62c64d` — Add SQL Server persistence with EF Core
- `526b043` — Add employee domain model, validation and application service

I approve moving to Stage 4: ASP.NET Core Web API.

Before modifying any files, inspect the existing solution and present a detailed implementation plan.

Stage 4 scope:

1. Implement REST API endpoints for Employee CRUD using the existing Application services.
2. Add Swagger / OpenAPI documentation and ensure Swagger UI is accessible in Development.
3. Configure centralized exception handling using ASP.NET Core ProblemDetails.
4. Map exceptions consistently:
   - Validation errors → 400
   - Not found → 404
   - Duplicate email / conflicts → 409
   - Unexpected errors → 500
5. Use correct HTTP status codes and response contracts.
6. Support pagination, search and filtering through the existing application query model.
7. Configure CORS for the React development client.
8. Add API health checks.
9. Add API integration tests where practical, without weakening the existing unit-test isolation.
10. Update README and AI usage documentation.

Constraints:
- Follow the existing Clean Architecture boundaries.
- Controllers must depend on Application abstractions, not Infrastructure implementations.
- Use asynchronous endpoints and CancellationToken.
- Do not add authentication, authorization, payroll calculation, or frontend implementation in this stage.
- Avoid unnecessary packages and abstractions.
- Preserve all existing functionality and tests.
- Do not commit automatically.
- Do not start Stage 5 without my explicit approval.

Verification:
- Build the full solution.
- Run all existing unit tests.
- Run the new API tests.
- Verify Swagger and API endpoints.
- Report actual results; never claim tests passed unless they were executed.

Present the plan and any concerns first. Wait for my approval before implementing Stage 4.
````

## 12. Stage 4 approval

````text
I approve the Stage 4 plan, including real SQL Server integration tests on `.\SQLEXPRESS` and the two proposed packages.

Please apply these additional safeguards:

1. **Integration test database safety**
   - Generate a unique database name for each test run.
   - Verify that the database does not already exist before creating it.
   - Drop only the database created by the current test run.
   - Never modify or drop `EmployeePayrollDb` or any pre-existing database.
   - If cleanup fails or the test process is interrupted, report the exact leftover database name and document safe manual cleanup instructions.
   - Ensure tests do not run destructive operations against the development database.

2. **CORS**
   - Keep allowed origins configurable through application configuration.
   - Use `http://localhost:5173` as the Development default.
   - Do not use `AllowAnyOrigin`.
   - Verify preflight requests and actual browser requests.

3. **Exception handling**
   - Return a consistent ProblemDetails response for unexpected 500 errors.
   - Never expose stack traces, SQL details, or internal exception messages in production responses.
   - Log the full exception details server-side.

4. **API behavior**
   - Preserve the existing Application and Domain business rules.
   - Ensure enum values are serialized as strings consistently in both JSON responses and OpenAPI schemas.
   - Ensure malformed JSON and validation errors use the same ProblemDetails format and camelCase field names.
   - Verify that POST returns 201 with a correct Location header and DELETE returns 204.

5. **Tests and documentation**
   - Keep all existing unit tests independent of SQL Server.
   - Clearly document that integration tests require SQL Server.
   - Add a safe, explicit command for running unit tests separately from integration tests.

Implement Stage 4 only after these conditions are incorporated. Do not commit automatically and do not start Stage 5 without my explicit approval.

Run the full build, all unit tests, and integration tests. Report actual results and any remaining limitations.
````
