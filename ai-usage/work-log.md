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
