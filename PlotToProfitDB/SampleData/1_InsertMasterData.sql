-- Fixed data the app needs before anyone can log in. Runs on the server too.

-- The starting materials (the builder can add more under Materials).
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Cement', 'Bag');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Bricks', 'Piece');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Sand', 'Brass');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Kapchi', 'Brass');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Steel', 'Kg');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Tiles', 'Box');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('POP', 'Bag');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Bathroom Fittings', 'Piece');
INSERT INTO dbo.Materials (MaterialName, MeasureUnit) VALUES ('Paint', 'Litre');

-- The first Builder login: phone 9999999999, password Builder@123.
-- PasswordHash is a BCrypt hash made with BCrypt.Net-Next, the same library the API uses;
-- the plain password is never stored. Change this password on the server after the first login.
INSERT INTO dbo.Users (FullName, PhoneNumber, PasswordHash, Role, ProjectId)
VALUES ('Builder', '9999999999', '$2a$11$gK8ZkQPGE8YXz5mn1u9MN.FQ15uExHWkheGMxVCHa1YHCr3qVS/eO', 'Builder', NULL);
