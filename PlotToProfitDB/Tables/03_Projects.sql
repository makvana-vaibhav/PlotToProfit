-- One project, built on part of a land (or all of it).
-- BuilderId is whose project it is: every builder who signs up sees only their own. Buildings, units,
-- purchases, expenses, attendance and sales belong to a builder through their project.
-- LandAreaUsedSqYd decides the project's share of what the land cost (see dbo.fnProjectLandCost). The
-- projects on a land can't use more than its area together: dbo.spProjectsManage checks that.
CREATE TABLE dbo.Projects (
    ProjectId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL CONSTRAINT FK_Projects_Builder REFERENCES dbo.Users(UserId),
    LandId INT NOT NULL REFERENCES dbo.Lands(LandId),
    LandAreaUsedSqYd DECIMAL(12,2) NOT NULL CHECK (LandAreaUsedSqYd > 0),
    ProjectName NVARCHAR(150) NOT NULL,
    ProjectType NVARCHAR(30) NOT NULL CHECK (ProjectType IN ('Row Houses', 'Residential Complex', 'Commercial Building', 'Commercial + Residential')),
    Location NVARCHAR(300) NULL,
    StartDate DATE NULL,
    Status NVARCHAR(20) NOT NULL DEFAULT ('Planning')
        CHECK (Status IN ('Planning', 'Under Construction', 'Completed')),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Projects_Builder_Name UNIQUE (BuilderId, ProjectName)
);

-- Users and Projects point at each other (a supervisor has a project), so this key can only be added now.
ALTER TABLE dbo.Users ADD CONSTRAINT FK_Users_Project FOREIGN KEY (ProjectId) REFERENCES dbo.Projects(ProjectId);
