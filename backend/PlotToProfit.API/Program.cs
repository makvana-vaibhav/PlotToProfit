using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using PlotToProfit.API.Configuration;
using PlotToProfit.API.Data;
using PlotToProfit.API.Helpers;
using PlotToProfit.API.Middleware;
using PlotToProfit.API.Repositories;
using PlotToProfit.API.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        // DB timestamps are stored as UTC but come back as Kind=Unspecified; force the "Z" suffix.
        options.JsonSerializerOptions.Converters.Add(new UtcDateTimeConverter());
        options.JsonSerializerOptions.Converters.Add(new UtcNullableDateTimeConverter());
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        // Form errors go back as one readable sentence, the same shape as our own errors:
        // { success: 0, message: "Area sq ft must be between 1 and 9999999." }
        options.InvalidModelStateResponseFactory = context =>
            new BadRequestObjectResult(new { success = 0, message = ValidationMessages.First(context.ModelState) });
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the JWT returned by /api/auth/login, no need to type \"Bearer \" first"
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        { new OpenApiSecuritySchemeReference("Bearer", document, null), new List<string>() }
    });
});

builder.Services.AddDbContext<PlotToProfitDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("PlotToProfitDb"))
        // EF warns that decimal properties have no SQL precision. That only matters when EF writes
        // to tables; here every write goes through a stored procedure, so the warning is just noise.
        .ConfigureWarnings(w => w.Ignore(SqlServerEventId.DecimalTypeDefaultWarning)));

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));
builder.Services.AddScoped<ITokenService, TokenService>();

builder.Services.Configure<SwaggerSettings>(builder.Configuration.GetSection("Swagger"));

builder.Services.Configure<EmailSettings>(builder.Configuration.GetSection("Email"));
builder.Services.AddScoped<IEmailSender, EmailSender>();
builder.Services.AddScoped<IEmailCodes, EmailCodes>();

builder.Services.Configure<UploadSettings>(builder.Configuration.GetSection("Uploads"));
builder.Services.AddSingleton<IFileStore, FileStore>();

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentBuilder, CurrentBuilder>();

builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<ILandRepository, LandRepository>();
builder.Services.AddScoped<IProjectRepository, ProjectRepository>();
builder.Services.AddScoped<ICostRepository, CostRepository>();
builder.Services.AddScoped<IWorkerRepository, WorkerRepository>();
builder.Services.AddScoped<ISaleRepository, SaleRepository>();
builder.Services.AddScoped<IFundRepository, FundRepository>();
builder.Services.AddScoped<IReportRepository, ReportRepository>();

var jwtSettings = builder.Configuration.GetSection("Jwt").Get<JwtSettings>()
    ?? throw new InvalidOperationException("Jwt configuration section is missing.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtSettings.Issuer,
            ValidAudience = jwtSettings.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.SecretKey)),
            RoleClaimType = ClaimTypes.Role
        };

        // A login token is valid for an hour. On every request, check that the account is still
        // active, with the same role, project and builder, so a deactivated accountant or
        // a moved supervisor is out at once. An accountant has no project, in the token or in the database.
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var principal = context.Principal!;
                var users = context.HttpContext.RequestServices.GetRequiredService<IUserRepository>();
                var userId = int.Parse(principal.FindFirstValue(JwtRegisteredClaimNames.Sub)!);
                var user = await users.GetAccountAsync(userId);
                var tokenProject = principal.FindFirstValue(ClaimNames.ProjectId);
                var tokenBuilder = principal.FindFirstValue(ClaimNames.BuilderId);

                if (user is null || !user.IsActive || !principal.IsInRole(user.Role)
                    || tokenProject != user.ProjectId?.ToString()
                    || tokenBuilder != user.BuilderId.ToString())
                    context.Fail("This account has been changed. Please log in again.");
            }
        };
    });

builder.Services.AddAuthorization();

var app = builder.Build();

app.UseMiddleware<ErrorHandlingMiddleware>();
app.UseMiddleware<SwaggerBasicAuthMiddleware>();
app.UseSwagger();
app.UseSwaggerUI();

app.UseHttpsRedirection();
app.UseCors("AllowFrontend");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
