import pandas as pd

df = pd.read_excel(r"C:\Users\youne\OneDrive - NTNU\IMT4126\responses.csv.xlsx")
df.columns = df.columns.str.strip()

# Apply minmax normalization
df["normalized_score"] = df.groupby("participant_pk")["compressed_score_0_100"].transform(
    lambda x: (x - x.min()) / (x.max() - x.min())
)

# Split into columns
jpeg_ai = df[df["compression_type"]== "JPEG-AI"]["normalized_score"].reset_index(drop=True)
jpeg_xl = df[df["compression_type"] == "JPEG-XL"]["normalized_score"].reset_index(drop=True)
avif = df[df["compression_type"] == "AVIF"]["normalized_score"].reset_index(drop=True)

# Save normalized file
norm_df = pd.DataFrame({
    "JPEG-AI": jpeg_ai,
    "JPEG-XL": jpeg_xl,
    "AVIF": avif
})

norm_df.to_excel(r"C:\Users\youne\OneDrive - NTNU\IMT4126\normalized_scores.xlsx", index=False)
print("Normalized file created")
