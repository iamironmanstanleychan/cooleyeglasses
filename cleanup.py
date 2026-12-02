import os

# Match your exact folder name ("BrandModel" or "brandmodel")
ROOT_DIR = "BrandModel"

# Set to True first to preview what will be deleted; change to False to actually delete
DRY_RUN = False

# Allowed extensions (change to {".jpg"} if you want ONLY .jpg and want to delete .png/.svg too)
ALLOWED_EXTS = {".jpg", ".jpeg", ".png", ".svg"}

deleted_count = 0
kept_count = 0

for brand in os.listdir(ROOT_DIR):
    brand_path = os.path.join(ROOT_DIR, brand)
    if not os.path.isdir(brand_path):
        continue  # Keeps brand-level banners (e.g., Lindberg banner) untouched

    for model in os.listdir(brand_path):
        model_path = os.path.join(brand_path, model)
        if not os.path.isdir(model_path):
            continue

        # Build exact allowed filenames for this model folder (e.g., RB3025JM002_0 .. _3)
        allowed_bases = {f"{model}_{i}".lower() for i in ["0", "1", "2", "3"]}

        for file in os.listdir(model_path):
            file_path = os.path.join(model_path, file)
            if not os.path.isfile(file_path):
                continue

            name_no_ext, ext = os.path.splitext(file)
            is_valid_name = name_no_ext.lower() in allowed_bases
            is_valid_ext = ext.lower() in ALLOWED_EXTS

            if is_valid_name and is_valid_ext:
                kept_count += 1
            else:
                if DRY_RUN:
                    print(f"[DRY RUN - Would Delete]: {file_path}")
                else:
                    os.remove(file_path)
                    print(f"[DELETED]: {file_path}")
                deleted_count += 1

print("\n--- Summary ---")
print(f"Valid files kept: {kept_count}")
if DRY_RUN:
    print(f"Extra files found to delete: {deleted_count}")
    print("Set DRY_RUN = False in the script and run again to permanently delete them.")
else:
    print(f"Extra files permanently deleted: {deleted_count}")
