using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class WorkerRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), IWorkerRepository
{
    public Task<List<WorkerRow>> GetWorkersAsync(int? workerId = null, bool? isActive = null, string? search = null, bool showMoney = true) =>
        QueryAsync<WorkerRow>($"EXEC dbo.spWorkersGet @BuilderId = {BuilderId}, @WorkerId = {workerId}, @IsActive = {isActive}, @Search = {search}, @ShowMoney = {showMoney}");

    public Task<ManageResult?> ManageWorkerAsync(string action, int? workerId, WorkerRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spWorkersManage @BuilderId = {BuilderId}, @Action = {action}, @WorkerId = {workerId}, @FullName = {r?.FullName},
                 @PhoneNumber = {r?.PhoneNumber}, @Skill = {r?.Skill}, @DailyWage = {r?.DailyWage},
                 @IsActive = {r?.IsActive}
            """);

    // Project + date: every active worker with their status for that day.
    public Task<List<AttendanceSheetRow>> GetAttendanceSheetAsync(int projectId, DateOnly date, bool showMoney) =>
        QueryAsync<AttendanceSheetRow>($"EXEC dbo.spAttendanceGet @BuilderId = {BuilderId}, @SheetDate = {date}, @ProjectId = {projectId}, @ShowMoney = {showMoney}");

    // No sheet date: saved days for a worker and/or project in a date range.
    public Task<List<AttendanceRow>> GetAttendanceAsync(int? workerId, int? projectId, DateOnly? fromDate, DateOnly? toDate, bool showMoney) =>
        QueryAsync<AttendanceRow>($"""
            EXEC dbo.spAttendanceGet @BuilderId = {BuilderId}, @ProjectId = {projectId}, @WorkerId = {workerId},
                 @FromDate = {fromDate}, @ToDate = {toDate}, @ShowMoney = {showMoney}
            """);

    public Task<ManageResult?> SaveAttendanceAsync(int workerId, int projectId, DateOnly date, string status) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spAttendanceManage @BuilderId = {BuilderId}, @Action = {"SAVE"}, @WorkerId = {workerId}, @ProjectId = {projectId},
                 @AttendanceDate = {date}, @Status = {status}
            """);

    public Task<ManageResult?> DeleteAttendanceAsync(int attendanceId) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spAttendanceManage @BuilderId = {BuilderId}, @Action = {"DELETE"}, @AttendanceId = {attendanceId}");

    public Task<List<WorkerPaymentRow>> GetPaymentsAsync(int? paymentId = null, int? workerId = null, string? paymentType = null,
        DateOnly? fromDate = null, DateOnly? toDate = null) =>
        QueryAsync<WorkerPaymentRow>($"""
            EXEC dbo.spWorkerPaymentsGet @BuilderId = {BuilderId}, @PaymentId = {paymentId}, @WorkerId = {workerId}, @PaymentType = {paymentType},
                 @FromDate = {fromDate}, @ToDate = {toDate}
            """);

    public Task<ManageResult?> ManagePaymentAsync(string action, int? paymentId, WorkerPaymentRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spWorkerPaymentsManage @BuilderId = {BuilderId}, @Action = {action}, @PaymentId = {paymentId}, @WorkerId = {r?.WorkerId},
                 @PaymentDate = {r?.PaymentDate}, @PaymentType = {r?.PaymentType}, @Amount = {r?.Amount}, @Notes = {r?.Notes}
            """);
}
