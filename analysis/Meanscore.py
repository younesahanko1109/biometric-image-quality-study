import pandas as pd

responses = pd.read_excel(r"C:\Users\youne\OneDrive - NTNU\IMT4126\responses.csv.xlsx")
participants = pd.read_excel(r"C:\Users\youne\OneDrive - NTNU\IMT4126\participants_rows.csv.xlsx")

#Remove extra spaces from column names to avoid merge issues
responses.columns = responses.columns.str.strip()
participants.columns = participants.columns.str.strip()

# Combine response data with participant data using participant IDs
df = pd.merge(responses, participants, left_on="participant_pk", right_on="id")

print("\nMean and standard deviation per compression type:\n")
results = df.groupby("compression_type")["compressed_score_0_100"].agg(["mean", "std"])
print(results.round(2))

