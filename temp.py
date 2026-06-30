import mysql.connector

conn = mysql.connector.connect(
    host="localhost",
    user="root",
    password="farheen2004",
    database="horizonhope"
)
cursor = conn.cursor()
cursor.execute("UPDATE assignment SET status = 'in-progress' WHERE R_id = 23 AND U_id = 115")
print("Rowcount:", cursor.rowcount)
conn.commit()
cursor.execute("SELECT status FROM assignment WHERE R_id = 23 AND U_id = 115")
print(cursor.fetchone())
conn.close()