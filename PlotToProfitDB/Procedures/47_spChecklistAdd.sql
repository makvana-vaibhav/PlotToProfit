-- Fills in the usual checklist, with the names used in Gujarat, so the builder only has to tick things off.
-- They can add, rename and remove rows afterwards.
--   A new land:    its papers, and the NA permission.
--   A new project: its government approvals. Blocks need three more than row houses.
-- Called by spLandsManage and spProjectsManage (inside their transaction), never by the API itself.
CREATE OR ALTER PROCEDURE dbo.spChecklistAdd
    @LandId INT = NULL,
    @ProjectId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @LandId IS NOT NULL
    BEGIN
        INSERT INTO dbo.Documents (LandId, Title)
        SELECT @LandId, v.Title
        FROM (VALUES
            (1, 'Sale deed'),
            (2, '7/12 and 8A extract'),
            (3, 'Title clearance report'),
            (4, 'NA order'),
            (5, 'Property tax receipt'),
            (6, 'Seller''s ID proof')
        ) v (SortNo, Title)
        ORDER BY v.SortNo;

        INSERT INTO dbo.Approvals (LandId, ApprovalName) VALUES (@LandId, 'NA permission');
    END

    IF @ProjectId IS NOT NULL
        INSERT INTO dbo.Approvals (ProjectId, ApprovalName)
        SELECT @ProjectId, v.ApprovalName
        FROM (VALUES
            (1, 'Development permission (plan approval)', 0),
            (2, 'RERA registration', 0),
            (3, 'Environment clearance', 1),
            (4, 'Fire NOC', 1),
            (5, 'Lift licence', 1),
            (6, 'Electricity connection', 0),
            (7, 'Water and drainage connection', 0),
            (8, 'BU permission', 0)
        ) v (SortNo, ApprovalName, OnlyBlocks)
        WHERE v.OnlyBlocks = 0
           OR EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND ProjectType IN ('Apartments', 'Commercial Building'))
        ORDER BY v.SortNo;
END
