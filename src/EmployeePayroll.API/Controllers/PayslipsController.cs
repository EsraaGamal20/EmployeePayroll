using System.Net.Mime;
using EmployeePayroll.Application.Payroll;
using Microsoft.AspNetCore.Mvc;

namespace EmployeePayroll.API.Controllers;

[ApiController]
[Route("api/employees/{employeeId:guid}/payslip")]
public class PayslipsController(IPayslipService payslipService) : ControllerBase
{
    /// <summary>Calculates an employee's payslip for one month.</summary>
    /// <param name="employeeId">The employee's ID.</param>
    /// <response code="200">The payslip. It is calculated from current data and not stored.</response>
    /// <response code="400">The month is missing, malformed or in the future.</response>
    /// <response code="401">The token is missing, invalid or expired.</response>
    /// <response code="404">No employee has this ID.</response>
    /// <response code="409">The employee is inactive, was hired after this month, or has deductions above the gross salary.</response>
    [HttpGet]
    [ProducesResponseType<PayslipResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError, MediaTypeNames.Application.ProblemJson)]
    public async Task<ActionResult<PayslipResponse>> Get(
        Guid employeeId,
        [FromQuery] PayslipQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await payslipService.GetPayslipAsync(employeeId, query, cancellationToken));
    }
}
