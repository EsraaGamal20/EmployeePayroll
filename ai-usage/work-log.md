# AI work log

What the AI assistant produced at each stage, and the decisions behind it. The prompts are in [prompts.md](prompts.md).

## Stage 1: Solution setup

**Tool:** Claude Code (Claude Opus 5.6)

**Process:** The assistant inspected the environment and proposed a plan. The developer approved it with conditions before any project files were created.

**Produced**

- The .NET solution, five projects and their references, scaffolded with `dotnet new` and stripped of template sample code.
- `AddApplication` and `AddInfrastructure` registration methods, and a minimal `Program.cs`.
- The React client, scaffolded with `create-vite` and reduced to a placeholder page.
- The README and this folder.

**Decisions**

| Decision | Reason |
|---|---|
| Pin the SDK in `global.json` | The development machine defaults to .NET 11, and the project targets .NET 10. |
| Treat warnings as errors | Catches nullability and similar problems from the start. |
| Use ASP.NET Core's OpenAPI generation with only the Swagger UI package | Provides Swagger without a second document generator. |
| Remove `coverlet.collector` from the test template | Coverage reporting is not a requirement. |
| Set `strict` explicitly in both TypeScript configs | The Vite template does not state it, and it is a project requirement. |
| Leave out EF Core, FluentValidation, React Router, Axios and Vitest | Each will be added in the stage that first uses it. |

**Not included:** business logic, entities, unit tests and Git initialization.

## Stage 2: Domain and Application layers

**Tool:** Claude Code (Claude Opus 5.6)

**Process:** The assistant read the assessment brief and proposed a design. The developer approved it with adjustments before any code was written.

**AI-generated:** all Stage 2 code and tests, and the README changes.

**Produced**

- `Employee` and `EmployeeStatus` in Domain.
- Requests, response, list query, validators, repository interface and `EmployeeService` in Application.
- Unit tests for the entity, the validators and the service, using a handwritten fake repository and a fixed clock.

**Decisions**

| Decision | Reason |
|---|---|
| Check email uniqueness in the service, not a validator | Validators stay free of data access, and a duplicate can be reported as a conflict (409) instead of invalid input (400). |
| One `Employee.NormalizeEmail` method | Storage and the duplicate check cannot disagree about what counts as the same email. |
| Share field rules through `IEmployeeDetails` | Create and update have the same rules, so they are written once. |
| Nullable request fields | A missing date, salary or status is reported instead of becoming a default value. |
| Use .NET's `TimeProvider` | Date validation can be tested without a custom clock interface. |
| Register validators by hand | Three lines of code do not justify another package. |
| Do not register `EmployeeService` yet | It needs a repository implementation, and ASP.NET Core checks registrations at startup in Development. |
