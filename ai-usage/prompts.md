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
