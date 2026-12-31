# Demo data tools

Two tools that work on **one builder's account**. No other builder is touched.

| File | What it does |
|---|---|
| `seed_demo.py` | Fills an **empty** account with demo data, through the API |
| `clear_builder.sql` | Deletes **everything** of one builder, straight in the database |

## Fill an account

You need Python 3.8 or newer, the API running, and a builder who can log in and has no data yet.
Type this in bash. The passwords are asked for, so they are not kept in the history:

```bash
export API_URL=http://localhost:5041
export SEED_BUILDER_PHONE=...  SEED_ACCOUNTANT_PHONE=...  SEED_SUPERVISOR_PHONE=...
for who in BUILDER ACCOUNTANT SUPERVISOR; do
  read -rsp "Password of the $who: " value; echo; export "SEED_${who}_PASSWORD=$value"
done
python3 tools/seed_demo.py
```

- The accountant and the supervisor are created with the phone numbers and passwords you give.
- It makes 5 lands, 6 projects with 212 units, approvals, papers with sample PDFs, purchases, expenses, workers, attendance, sales, payments and funds, and ends with a table of the cost and profit of each project.
- The data is the same on every run; the dates move with today.
- All people, suppliers and approval numbers are invented. Phone numbers start with 55500, which no Indian mobile number does.
- If it stops half way, the message says why. Clear the account, then run it again.

## Clear an account

**There is no way back except a backup, so make one first.** Use a database login that may delete from the tables.

```bash
sqlcmd -S <server> -d <database> -U <user> -C -I -b -W \
  -v BuilderPhone=<10 digits> DeleteBuilder=0 -i tools/clear_builder.sql | tee clear.log
```

- `DeleteBuilder=0` keeps the builder's own login, with its password. `1` deletes that too.
- It also deletes the builder's materials list and the logins of their accountants and supervisors.
- It is one transaction: with any error, or a number that is not a builder's, nothing is deleted.
- It prints the rows deleted from each table, then the uploaded files that nobody needs any more. SQL Server can't delete files. On the server, from the folder with `docker-compose.yml`:

```bash
grep -oE '^[0-9a-f]{32}\.[a-z]+' clear.log | sed 's|^|/data/uploads/|' | xargs docker compose exec -T api rm -f
```

SQL Server in a container, with no `sqlcmd` on this computer (the password comes from `SQLCMDPASSWORD` in your shell):

```bash
docker exec -e SQLCMDPASSWORD -i <container> /opt/mssql-tools18/bin/sqlcmd -S localhost -d <database> -U <user> -C -I -b -W \
  -v BuilderPhone=<10 digits> DeleteBuilder=0 < tools/clear_builder.sql | tee clear.log
```
