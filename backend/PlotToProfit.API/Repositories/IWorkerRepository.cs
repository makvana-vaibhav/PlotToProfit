using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Workers, their attendance, and the money given to them.
public interface IWorkerRepository
{
    Task<List<WorkerRow>> GetWorkersAsync(int? workerId = null, bool? isActive = null, string? search = null);
    Task<ManageResult?> ManageWorkerAsync(string action, int? workerId, WorkerRequest? r = null);

    Task<List<AttendanceSheetRow>> GetAttendanceSheetAsync(int projectId, DateOnly date);
    Task<List<AttendanceRow>> GetAttendanceAsync(int? workerId, int? projectId, DateOnly? fromDate, DateOnly? toDate);
    Task<ManageResult?> SaveAttendanceAsync(int workerId, int projectId, DateOnly date, string status);
    Task<ManageResult?> DeleteAttendanceAsync(int attendanceId);

    Task<List<WorkerPaymentRow>> GetPaymentsAsync(int? paymentId = null, int? workerId = null, string? paymentType = null,
        DateOnly? fromDate = null, DateOnly? toDate = null);
    Task<ManageResult?> ManagePaymentAsync(string action, int? paymentId, WorkerPaymentRequest? r = null);
}
