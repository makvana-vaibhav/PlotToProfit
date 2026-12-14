# Build the API, then run it on the smaller ASP.NET runtime image.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, so this layer is cached until the packages change.
COPY PlotToProfit.API.csproj ./
RUN dotnet restore PlotToProfit.API.csproj

COPY . .
RUN dotnet publish PlotToProfit.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

# Settings come from environment variables (see docker-compose.yml and .env.example),
# never from an appsettings.json inside the image.
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

ENTRYPOINT ["dotnet", "PlotToProfit.API.dll"]
