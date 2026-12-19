from datasets import load_from_disk

queries = load_from_disk("data/persona_queries")["full"]

fields = [
    "groundtruth_preference_obj",
    "supporting_history",
    "distractor_preferences",
    "rubrics",
    "golden_response",
    "inferior_response"
]

for field in fields:
    print(f"\n{'='*60}")
    print(f"FIELD: {field}")
    print("=" * 60)

    for i in range(2):
        value = queries[i][field]
        print(f"\nSample {i+1}:")
        print(str(value)[:1000] if value else "Empty")