using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

public class WorkerRepository(PlotToProfitDbContext context) : RepositoryBase(context), IWorkerRepository
{
    public Task<List<WorkerRow>> GetWorkersAsync(int? workerId = null, bool? isActive = null, string? search = null) =>
        QueryAsync<WorkerRow>($"EXEC dbo.spWorkersGet @WorkerId = {workerId}, @IsActive = {isActive}, @Search = {search}");

    public Task<ManageResult?> ManageWorkerAsync(string action, int? workerId, WorkerRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spWorkersManage @Action = {action}, @WorkerId = {workerId}, @FullName = {r?.FullName},
                 @PhoneNumber = {r?.PhoneNumber}, @Skill = {r?.Skill}, @DailyWage = {r?.DailyWage},
                 @IsActive = {r?.IsActive}
            """);

    // Project + date: every active worker with their status for that day.
    public Task<List<AttendanceSheetRow>> GetAttendanceSheetAsync(int projectId, DateOnly date) =>
        QueryAsync<AttendanceSheetRow>($"EXEC dbo.spAttendanceGet @SheetDate = {date}, @ProjectId = {projectId}");

    // No sheet date: saved days for a worker and/or project in a date range.
    public Task<List<AttendanceRow>> GetAttendanceAsync(int? workerId, int? projectId, DateOnly? fromDate, DateOnly? toDate) =>
        QueryAsync<AttendanceRow>($"""
            EXEC dbo.spAttendanceGet @ProjectId = {projectId}, @WorkerId = {workerId},
                 @FromDate = {fromDate}, @ToDate = {toDate}
            """);

    public Task<ManageResult?> SaveAttendanceAsync(int workerId, int projectId, DateOnly date, string status) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spAttendanceManage @Action = {"SAVE"}, @WorkerId = {workerId}, @ProjectId = {projectId},
                 @AttendanceDate = {date}, @Status = {status}
            """);

    public Task<ManageResult?> DeleteAttendanceAsync(int attendanceId) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spAttendanceManage @Action = {"DELETE"}, @AttendanceId = {attendanceId}");

    public Task<List<WorkerPaymentRow>> GetPaymentsAsync(int? paymentId = null, int? workerId = null, string? paymentType = null,
        DateOnly? fromDate = null, DateOnly? toDate = null) =>
        QueryAsync<WorkerPaymentRow>($"""
            EXEC dbo.spWorkerPaymentsGet @PaymentId = {paymentId}, @WorkerId = {workerId}, @PaymentType = {paymentType},
                 @FromDate = {fromDate}, @ToDate = {toDate}
            """);

    public Task<ManageResult?> ManagePaymentAsync(string action, int? paymentId, WorkerPaymentRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spWorkerPaymentsManage @Action = {action}, @PaymentId = {paymentId}, @WorkerId = {r?.WorkerId},
                 @PaymentDate = {r?.PaymentDate}, @PaymentType = {r?.PaymentType}, @Amount = {r?.Amount}, @Notes = {r?.Notes}
            """);
}
