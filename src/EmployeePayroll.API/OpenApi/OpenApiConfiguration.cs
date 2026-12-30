using Microsoft.OpenApi;

namespace EmployeePayroll.API.OpenApi;

public static class OpenApiConfiguration
{
    public static IServiceCollection AddConfiguredOpenApi(this IServiceCollection services) =>
        services.AddOpenApi(options =>
        {
            options.AddSchemaTransformer((schema, context, _) =>
            {
                // The generator lists an enum's string values but leaves out the type.
                if (context.JsonTypeInfo.Type.IsEnum)
                {
                    schema.Type = JsonSchemaType.String;
                }

                return Task.CompletedTask;
            });

            options.AddDocumentTransformer<BearerSecurityTransformer>();
            options.AddOperationTransformer<BearerSecurityTransformer>();
        });
}
