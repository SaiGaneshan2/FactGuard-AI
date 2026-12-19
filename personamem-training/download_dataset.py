
from datasets import load_dataset

DATASET_NAME = "bowen-upenn/PersonaMem-v3"

print("Loading PersonaMem-v3...")

context = load_dataset(DATASET_NAME, "persona_context")
profiles = load_dataset(DATASET_NAME, "persona_profiles")
queries = load_dataset(DATASET_NAME, "persona_queries")


def inspect_dataset(name, dataset):
    print(f"\n--- {name} ---")

    for split_name, split_data in dataset.items():
        print("Split:", split_name)
        print("Rows:", len(split_data))
        print("Columns:", split_data.column_names)

        print("\nFirst record:")
        print(split_data[0])


inspect_dataset("CONTEXT", context)
inspect_dataset("PROFILES", profiles)
inspect_dataset("QUERIES", queries)


context.save_to_disk("data/persona_context")
profiles.save_to_disk("data/persona_profiles")
queries.save_to_disk("data/persona_queries")

print("\nAll datasets saved successfully!")
