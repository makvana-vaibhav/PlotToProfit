-- Fixed data the app needs before anyone can log in. Runs on the server too.

-- The first Builder login: phone 9999999999, password Builder@123, with the starting materials.
-- The hash is a BCrypt hash made with BCrypt.Net-Next, the same library the API uses;
-- the plain password is never stored. Change this password on the server after the first login.
-- Other builders make their own login on the Sign up page (the same procedure).
EXEC dbo.spSignUp @FullName = 'Builder', @PhoneNumber = '9999999999',
     @PasswordHash = '$2a$11$gK8ZkQPGE8YXz5mn1u9MN.FQ15uExHWkheGMxVCHa1YHCr3qVS/eO';
