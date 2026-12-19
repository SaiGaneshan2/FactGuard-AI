
import os
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from groq import Groq
from pydantic import BaseModel, Field


# Load the existing PromptScore environment file
BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR.parent / "promptscore" / ".env"

load_dotenv(ENV_PATH)

API_KEY = os.getenv("GROQ_API_KEY")
MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

if not API_KEY:
    raise RuntimeError(
        f"GROQ_API_KEY not found. Check: {ENV_PATH}"
    )

client = Groq(api_key=API_KEY)


# Structured memory schema
class Memory(BaseModel):
    memory: str
    category: str
    polarity: Literal["positive", "negative", "neutral"]
    evidence: str
    confidence: float = Field(ge=0, le=1)
    evidence_type: Literal["explicit", "implicit"]
    status: Literal["active", "uncertain", "contradicted"]


class MemoryExtraction(BaseModel):
    memories: list[Memory]


SYSTEM_PROMPT = """
You are an intelligent long-term user memory extraction engine.

Analyze the supplied conversation and extract useful,
evidence-backed information about the user.

Extract:
- Interests and preferences
- Positive and negative preferences
- Goals and ongoing projects
- Technical and working preferences
- Explicit constraints
- Changes and contradictions in preferences

Rules:
1. Never invent user information.
2. Distinguish explicit statements from implicit signals.
3. Do not treat weak evidence as a confirmed preference.
4. Preserve negative preferences.
5. Detect contradictions when evidence supports them.
6. Ignore irrelevant information.
7. Do not infer sensitive personal attributes.
8. Include evidence for every extracted memory.
9. Assign confidence based on evidence strength.
10. Return an empty memories list if nothing useful exists.

Return JSON matching this structure:
{
  "memories": [
    {
      "memory": "User enjoys ...",
      "category": "interest",
      "polarity": "positive",
      "evidence": "Evidence from conversation",
      "confidence": 0.95,
      "evidence_type": "explicit",
      "status": "active"
    }
  ]
}
"""


def extract_memories(conversation: str) -> MemoryExtraction:

    if not conversation.strip():
        return MemoryExtraction(memories=[])

    response = client.chat.completions.create(
        model=MODEL,
        messages=[
            {
                "role": "system",
                "content": SYSTEM_PROMPT
            },
            {
                "role": "user",
                "content": conversation
            }
        ],
        temperature=0.1,
        response_format={"type": "json_object"}
    )

    content = response.choices[0].message.content

    return MemoryExtraction.model_validate_json(content)


if __name__ == "__main__":

    sample_conversation = """
    User: I enjoy making homemade Japanese karaage.
    User: I regularly watch cooking tutorials.
    User: I dislike bushcraft and survival content.
    """

    result = extract_memories(sample_conversation)

    print("\nEXTRACTED MEMORIES\n")

    for memory in result.memories:
        print(memory.model_dump_json(indent=4))
        print("-" * 50)
