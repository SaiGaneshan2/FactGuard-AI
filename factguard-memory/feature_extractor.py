
import re
from collections import Counter

FEATURE_NAMES = [
    # 1. Communication style (5)
    "conciseness",
    "formality",
    "simplicity",
    "technical_depth",
    "conversational_tone",

    # 2. Question patterns (5)
    "technical_questions",
    "conceptual_questions",
    "follow_up_questions",
    "comparison_requests",
    "practical_requests",

    # 3. Technical preferences (5)
    "programming_language_preference",
    "framework_preference",
    "tool_preference",
    "platform_preference",
    "model_preference",

    # 4. Learning behaviour (5)
    "example_requests",
    "step_by_step_requests",
    "simplification_requests",
    "theory_requests",
    "code_demonstration_requests",

    # 5. Output preferences (5)
    "bullet_point_preference",
    "table_preference",
    "code_output_preference",
    "summary_preference",
    "structured_output_preference",

    # 6. Interaction patterns (7)
    "average_message_length",
    "clarification_frequency",
    "topic_continuity",
    "correction_frequency",
    "task_switching_frequency",
    "detail_expansion_frequency",
    "simplification_frequency"
]

assert len(FEATURE_NAMES) == 32

def create_empty_feature_vector():
    """
    Creates an initial 32-dimensional feature vector.
    All values start at zero because no behaviour
    has been observed yet.
    """
    return {name: 0.0 for name in FEATURE_NAMES}


def contains_any(text, keywords):
    return any(word in text for word in keywords)


def extract_features(conversation):
    """
    Extract 32 numerical features from a list of user messages.

    Each message is treated as one interaction.
    """
    messages = [message.lower().strip() for message in conversation if message.strip()]
    features = create_empty_feature_vector()

    if not messages:
        return features

    total = len(messages)

    def frequency(keywords):
        return sum(
            contains_any(message, keywords)
            for message in messages
        ) / total

    # 1. Communication style
    features["conciseness"] = frequency([
        "short answer", "briefly", "be concise"
    ])
    features["formality"] = frequency([
        "formal", "professionally", "official tone"
    ])
    features["simplicity"] = frequency([
        "simplify", "easy to understand", "simple words"
    ])
    features["technical_depth"] = frequency([
        "technical details", "in depth", "architecture",
        "implementation details"
    ])
    features["conversational_tone"] = frequency([
        "explain casually", "in simple language"
    ])

    # 2. Question patterns
    features["technical_questions"] = frequency([
        "python", "machine learning", "algorithm",
        "database", "programming", "neural network"
    ])
    features["conceptual_questions"] = frequency([
        "what is", "why does", "how does", "explain"
    ])
    features["follow_up_questions"] = sum(
        contains_any(message, ["also", "what about", "and then", "but why"])
        for message in messages[1:]
    ) / max(total - 1, 1)
    features["comparison_requests"] = frequency([
        "compare", "difference between", "versus", " vs "
    ])
    features["practical_requests"] = frequency([
        "implement", "build", "write code", "create",
        "give example"
    ])

    # 3. Technical preferences
    features["programming_language_preference"] = frequency([
        "python", "javascript", "java", "c++"
    ])
    features["framework_preference"] = frequency([
        "pytorch", "tensorflow", "fastapi", "react"
    ])
    features["tool_preference"] = frequency([
        "vscode", "jupyter", "docker", "kaggle"
    ])
    features["platform_preference"] = frequency([
        "mac", "windows", "linux", "colab"
    ])
    features["model_preference"] = frequency([
        "open-source", "llm", "transformer", "gru"
    ])

    # 4. Learning behaviour
    features["example_requests"] = frequency([
        "example", "for instance", "demonstrate"
    ])
    features["step_by_step_requests"] = frequency([
        "step by step", "one step at a time", "stepwise"
    ])
    features["simplification_requests"] = frequency([
        "simplify", "easy to understand", "in simple terms"
    ])
    features["theory_requests"] = frequency([
        "theory", "concept", "mathematical explanation"
    ])
    features["code_demonstration_requests"] = frequency([
        "code", "implementation", "program"
    ])

    # 5. Output preferences
    features["bullet_point_preference"] = frequency([
        "bullet points", "in points", "list the"
    ])
    features["table_preference"] = frequency([
        "table", "tabular"
    ])
    features["code_output_preference"] = frequency([
        "code", "script", "program"
    ])
    features["summary_preference"] = frequency([
        "summarize", "summary", "in short"
    ])
    features["structured_output_preference"] = frequency([
        "structured", "format", "flowchart", "organize"
    ])

    # 6. Interaction patterns
    word_counts = [len(message.split()) for message in messages]
    features["average_message_length"] = min(
        sum(word_counts) / total / 100, 1.0
    )
    features["clarification_frequency"] = frequency([
        "i mean", "what i meant", "not that", "let me clarify"
    ])
    features["correction_frequency"] = frequency([
        "that's wrong", "incorrect", "you misunderstood", "not correct"
    ])
    features["detail_expansion_frequency"] = frequency([
        "more detail", "elaborate", "explain further"
    ])
    features["simplification_frequency"] = frequency([
        "make it simpler", "explain simply", "easier"
    ])

    # Topic continuity and task switching need semantic analysis.
    features["topic_continuity"] = 0.0
    features["task_switching_frequency"] = 0.0

    return features


if __name__ == "__main__":
    sample_conversation = [
        "Explain GRU in simple terms.",
        "Give me a Python implementation.",
        "Explain step by step.",
        "Compare GRU and LSTM.",
        "Give me more detail about the architecture."
    ]

    result = extract_features(sample_conversation)

    print("Extracted features:", len(result))

    for name, value in result.items():
        print(f"{name:35} {value:.3f}")
