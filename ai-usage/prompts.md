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

## 13. Stage 5 request (stopped because Stage 4 was not committed)

````text
We are starting Stage 5: Payroll Engine.

Before doing anything, perform a READ-ONLY inspection. Do not create, edit, or delete any files.

First:
1. Check the current Git status and recent commits.
2. Confirm whether Stage 4 has been committed.
3. Inspect the existing Domain, Application, Infrastructure, and API architecture.
4. Review the existing employee service, repository, validation, exception handling, and integration/unit test patterns.

If Stage 4 has uncommitted changes, STOP and report them. Do not start Stage 5 until I confirm how to proceed.

If the working tree is clean and Stage 4 is committed, prepare a detailed Stage 5 implementation plan covering:

**Payroll requirements**
- Gross Salary = Base Monthly Salary + Allowances.
- Calculate progressive income tax using configurable tax brackets.
- Calculate social insurance as a configurable percentage of base salary, with an optional configurable cap.
- Support other deductions.
- Net Salary = Gross Salary - Income Tax - Social Insurance - Other Deductions.

**Design requirements**
- Keep payroll business logic independent of ASP.NET Core and EF Core.
- Follow the existing Clean Architecture boundaries.
- Use decimal for all monetary calculations.
- Keep tax brackets, tax rates, social insurance rate, and cap configurable; do not hardcode business rates in the calculation logic.
- Explain where payroll configuration should live and how it will be loaded.
- Define how allowances and other deductions will be supplied and validated.
- Define how inactive employees should be handled.
- Define the rounding strategy and bracket-boundary behavior.
- Add a payslip endpoint:
  GET /api/employees/{id}/payslip?month=2026-03

**Testing requirements**
Include unit tests for:
- Progressive tax calculations.
- Exact tax bracket boundaries.
- Zero allowances.
- Social insurance with and without a cap.
- Other deductions.
- Rounding.
- Inactive employees.
- Invalid payroll inputs.
- Net salary calculation.

Also plan integration tests for the payslip endpoint and its error responses.

Do not invent official tax or insurance rates. If sample values are needed, propose clearly labeled illustrative values in configuration and document that they are assumptions, not official rates.

**Important constraints**
- Do not introduce unnecessary packages, MediatR, CQRS, microservices, or overengineering.
- Do not change existing employee CRUD behavior.
- Run the relevant tests and build after implementation.
- Do not commit anything.
- Do not implement Stage 5 yet.

Return:
1. Git status and latest commits.
2. Your understanding of the existing architecture.
3. Proposed payroll design and configuration structure.
4. Proposed API contract and request/response examples.
5. Detailed implementation steps and files expected to change.
6. Risks, assumptions, and decisions that require my approval.

Wait for my approval before making any changes.
````

## 14. Stage 5 request

````text
Stage 4 has been committed successfully:

`1d6c938 Add employee REST API with integration tests`

Now prepare **Stage 5: Payroll Calculation Engine**.

### Important rules
- Start with a read-only inspection.
- Check `git status` first. If there are uncommitted changes, stop and report them.
- Review the existing Domain, Application, Infrastructure, API, and UnitTests architecture.
- Review the existing integration test patterns.
- Do not modify, create, or delete any files.
- Do not implement anything yet.
- Do not commit anything.

### Stage 5 requirements

Implement a monthly employee payslip calculation with:

1. **Gross Salary**
   - Base monthly salary + allowances.

2. **Progressive Income Tax**
   - Configurable tax brackets and rates.
   - Calculate tax progressively, not by applying one rate to the entire salary.
   - Brackets and rates must not be hardcoded in business logic.

3. **Social Insurance**
   - Configurable percentage of base salary.
   - Support an optional maximum salary cap.
   - Configuration must not be hardcoded in business logic.

4. **Other Deductions**
   - Support additional deductions.

5. **Net Salary**
   - Gross salary - income tax - social insurance - other deductions.

6. **Payslip API**
   - `GET /api/employees/{id}/payslip?month=2026-03`

7. **Business rules and edge cases**
   - Inactive employees.
   - Zero allowances.
   - Tax bracket boundaries.
   - Optional insurance cap.
   - Rounding and decimal precision.
   - Invalid month and invalid input values.

### Architecture expectations
Keep the existing Clean Architecture structure and follow its current conventions.

- Domain: payroll calculation concepts and business rules where appropriate.
- Application: payslip DTOs, calculation orchestration, and abstractions.
- Infrastructure: configuration loading and implementations where appropriate.
- API: payslip endpoint and consistent ProblemDetails errors.
- UnitTests: isolated payroll calculation tests.
- IntegrationTests: test the actual payslip API pipeline.

Use `decimal` for all monetary calculations.

### Configuration and assumptions
The assessment does not provide official tax brackets or rates.

Do not invent or present tax rates as official. Propose illustrative sample values stored in configuration, clearly label them as assumptions, and document them in the README.

### Your response
Prepare a detailed implementation plan covering:
- Files to create or modify.
- Responsibilities of each layer.
- Payroll calculation algorithm.
- Configuration structure and validation.
- API request/response contract.
- Inactive employee behavior.
- Rounding strategy.
- Unit and integration test cases.
- Risks and design decisions.

Wait for my approval before implementing Stage 5.
````

## 15. Stage 5 approval

````text
I reviewed the Stage 5 plan and approve its overall architecture and business decisions.

Before implementation, please incorporate these additional requirements:

1. **Strict configuration validation**
   - Ensure tax brackets are ordered correctly.
   - The first bracket must start from zero.
   - The final bracket must be unlimited.
   - Reject invalid, missing, overlapping, or inconsistent bracket definitions.
   - Detect unknown or misspelled configuration keys instead of silently ignoring them.
   - Fail application startup with a clear, actionable error message when payroll configuration is invalid.

2. **Date validation**
   - Reuse the existing `TimeProvider` abstraction.
   - Do not use `DateTime.Now` or `DateTime.Today` directly in business logic.
   - Ensure current-month and future-month validation is deterministic and unit-testable.

3. **Progressive tax calculation**
   - Add explicit tests for every bracket boundary.
   - Test the exact boundary, 0.01 below, and 0.01 above.
   - Verify that only the portion of income belonging to each bracket is taxed at that bracket's rate.

4. **Rounding**
   - Keep the approved strategy: two decimal places, midpoint rounding away from zero.
   - Round total tax and total insurance once, not individual bracket calculations.
   - Ensure the final payslip totals reconcile.

Keep all six previously proposed business decisions.

Do not introduce database tables or migrations for payroll in this stage.

You are now authorized to implement Stage 5.

Implementation rules:
- Follow the approved plan and existing project conventions.
- Do not modify existing employee CRUD behavior.
- Add meaningful unit and integration tests.
- Build and run all tests.
- Report exact test counts and build warnings/errors.
- Review the final Git diff.
- Update README and AI usage documentation.
- Do not commit anything.
- Do not start Stage 6 without my approval.

Start implementation now.
````

## 16. Stage 5 review

````text
Stage 5 implementation is complete. Before committing, perform a final read-only review.

1. Run:
   - `git status --short`
   - `git diff --check`
   - `git diff --stat`
   - `git diff` for all tracked changes.
2. Review all newly created Payroll files as well; do not review only tracked diffs.
3. Check for:
   - Business logic leaking into Infrastructure or API.
   - Incorrect progressive tax calculations or bracket boundaries.
   - Rounding inconsistencies.
   - Missing or weak validation.
   - Configuration validation gaps.
   - Incorrect HTTP status codes or ProblemDetails responses.
   - Missing cancellation token propagation.
   - Tests that don't actually verify the intended behavior.
4. Verify Employee CRUD behavior remains unchanged.
5. Do not modify any files.
6. Do not commit.
7. Report only actionable findings, with file names and line numbers. If no issues are found, explicitly say so.

Do not start Stage 6.
````

## 17. Stage 5 review fixes

````text
Yes, fix all three findings.

Please follow these constraints:

1. **Blank configuration values**
   - Reject `MaxInsurableSalary` when the setting is explicitly present but blank or whitespace.
   - Continue allowing it to be completely omitted.
   - Reject a blank `UpTo` on the final tax bracket if explicitly provided.
   - Continue allowing the final bracket's `UpTo` to be omitted.
   - Add focused tests for both cases, including valid omitted values.

2. **Culture-independent unit tests**
   - Replace culture-dependent decimal parsing in the identified payroll unit tests with `CultureInfo.InvariantCulture`.
   - Review all payroll unit tests for similar culture-dependent parsing.
   - Do not change production calculation behavior.
   - Run the affected tests under a culture that uses a decimal comma, such as `de-DE`, to verify the fix.

3. **README**
   - Update the deduction-extension explanation to include all affected files:
     `PayslipCalculator`, `PayrollPolicy`, `Payslip`, `PayslipResponse`, `PayrollOptions`, and `PayrollSettingsLoader`.
   - Keep the explanation concise and accurate.

After the fixes:

- Run a full solution build.
- Run all unit tests.
- Run all integration tests against SQL Server.
- Run `git diff --check`.
- Verify the existing Employee CRUD behavior remains unchanged.
- Report exact test counts and results.
- List every modified file and explain why it changed.

Do not commit.
Do not start Stage 6.
Do not make unrelated refactoring or design changes.

Stop after reporting the results and wait for my approval.
````

## 18. Stage 5 final verification

````text
Before I commit Stage 5, verify one thing. Do not start Stage 6.

1. Show me how PayrollSettingsLoader converts MaxInsurableSalary, UpTo and
   the rates to decimal. Confirm whether it is culture-invariant.
2. Run the payroll configuration integration tests under de-DE, using a
   temporary copy as before.
3. Confirm that an explicit null UpTo on any bracket except the last is
   rejected at startup, and that a test covers it.

If all three hold, change nothing except adding this prompt and the outcome
to ai-usage. If one fails, show me the failure and a proposed fix, and wait
for my approval.
````

## 19. Stage 5 commit

````text
Stage 5 is approved. Please commit the completed Stage 5 work only.

Before committing:
1. Review `git status` and the complete diff.
2. Confirm that only the intended Stage 5 files are included.
3. Do not include temporary files, test databases, build outputs, or unrelated changes.
4. Stage the intended files and create a commit with this message:

`Add configurable payroll calculation and payslip API`

After committing:
1. Show the new commit hash.
2. Show `git status --short --branch`.
3. Show the latest five commits.
4. Confirm that no unrelated files were committed.

Do not start Stage 6. Do not modify any source files. Stop after reporting the commit results and wait for my approval.
````
