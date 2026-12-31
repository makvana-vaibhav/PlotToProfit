using System.Net;
using System.Text.Json;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Middleware;

// Any error that escapes a controller comes back as the same shape as our own errors:
// { success: 0, message: "..." }, never a stack trace.
public class ErrorHandlingMiddleware(RequestDelegate next, ILogger<ErrorHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled exception occurred while processing request {Path}", context.Request.Path);
            await HandleExceptionAsync(context, ex);
        }
    }

    private static async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        context.Response.ContentType = "application/json";
        context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;

        var message = "An unexpected error occurred. Please try again.";

        if (exception is DbUpdateException dbEx)
        {
            message = DbErrorMessageMapper.Friendly(dbEx.InnerException?.Message ?? dbEx.Message);
            context.Response.StatusCode = (int)HttpStatusCode.BadRequest;
        }
        else if (exception is SqlException sqlEx)
        {
            message = DbErrorMessageMapper.Friendly(sqlEx.Message);
            context.Response.StatusCode = (int)HttpStatusCode.BadRequest;
        }
        else if (exception is ArgumentException argEx)
        {
            message = argEx.Message;
            context.Response.StatusCode = (int)HttpStatusCode.BadRequest;
        }
        else if (exception is BadHttpRequestException badRequestEx)
        {
            // Thrown by Kestrel while reading the request body, before the action runs.
            context.Response.StatusCode = badRequestEx.StatusCode;
            message = badRequestEx.StatusCode == StatusCodes.Status413PayloadTooLarge
                ? FileTypes.TooLarge
                : "The request could not be processed. Please check your input and try again.";
        }

        await context.Response.WriteAsync(JsonSerializer.Serialize(new { success = 0, message }));
    }
}
