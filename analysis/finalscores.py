import pandas as pd

# Load original file
df = pd.read_excel(r"C:\Users\youne\OneDrive - NTNU\IMT4126\responses.csv.xlsx")

# Separate scores into individual columns based on compression type
jpeg_ai = df[df["compression_type"] == "JPEG-AI"]["compressed_score_0_100"].reset_index(drop=True)
jpeg_xl = df[df["compression_type"] == "JPEG-XL"]["compressed_score_0_100"].reset_index(drop=True)
avif = df[df["compression_type"] == "AVIF"]["compressed_score_0_100"].reset_index(drop=True)

# Create table for visual comparison
clean_df = pd.DataFrame({
    "JPEG-AI": jpeg_ai,
    "JPEG-XL": jpeg_xl,
    "AVIF": avif
})

# Save new Excel file
clean_df.to_excel(r"C:\Users\youne\OneDrive - NTNU\IMT4126\final_scores.xlsx", index=False)
print("DONE - open final_scores.xlsx")
