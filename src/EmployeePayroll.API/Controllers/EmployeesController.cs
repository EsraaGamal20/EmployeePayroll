using System.Net.Mime;
using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Employees;
using Microsoft.AspNetCore.Mvc;

namespace EmployeePayroll.API.Controllers;

[ApiController]
[Route("api/employees")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError, MediaTypeNames.Application.ProblemJson)]
public class EmployeesController(IEmployeeService employeeService) : ControllerBase
{
    /// <summary>Lists employees by name, one page at a time.</summary>
    /// <response code="200">The requested page. It is empty if no employee matches.</response>
    /// <response code="400">A filter or paging value is invalid.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<EmployeeResponse>>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    public async Task<ActionResult<PagedResult<EmployeeResponse>>> List(
        [FromQuery] EmployeeListQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await employeeService.ListAsync(query, cancellationToken));
    }

    /// <summary>Gets one employee.</summary>
    /// <param name="id">The employee's ID.</param>
    /// <response code="200">The employee.</response>
    /// <response code="404">No employee has this ID.</response>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<EmployeeResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    public async Task<ActionResult<EmployeeResponse>> GetById(Guid id, CancellationToken cancellationToken)
    {
        return Ok(await employeeService.GetByIdAsync(id, cancellationToken));
    }

    /// <summary>Creates an employee.</summary>
    /// <response code="201">The new employee. The Location header holds its URL.</response>
    /// <response code="400">The request is malformed or a field is invalid.</response>
    /// <response code="409">Another employee already has this email.</response>
    [HttpPost]
    [ProducesResponseType<EmployeeResponse>(StatusCodes.Status201Created, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    public async Task<ActionResult<EmployeeResponse>> Create(
        CreateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        var employee = await employeeService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = employee.Id }, employee);
    }

    /// <summary>Replaces all of an employee's details.</summary>
    /// <param name="id">The employee's ID.</param>
    /// <response code="200">The updated employee.</response>
    /// <response code="400">The request is malformed or a field is invalid.</response>
    /// <response code="404">No employee has this ID.</response>
    /// <response code="409">Another employee already has this email.</response>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<EmployeeResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, MediaTypeNames.Application.ProblemJson)]
    public async Task<ActionResult<EmployeeResponse>> Update(
        Guid id,
        UpdateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await employeeService.UpdateAsync(id, request, cancellationToken));
    }

    /// <summary>Permanently deletes an employee.</summary>
    /// <param name="id">The employee's ID.</param>
    /// <response code="204">The employee was deleted.</response>
    /// <response code="404">No employee has this ID.</response>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await employeeService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
