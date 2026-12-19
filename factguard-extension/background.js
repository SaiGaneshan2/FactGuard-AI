
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const endpoints = {
    ANALYZE_PROMPT: {
      url: "http://localhost:3000/analyze",
      body: {
        prompt: message.prompt,
        model: message.model || "claude"
      }
    },

    GENERATE_QUESTIONS: {
      url: "http://localhost:3000/questions",
      body: {
        prompt: message.prompt,
        scoreOutput: message.scoreOutput
      }
    },

    REFINE_PROMPT: {
      url: "http://localhost:3000/refine",
      body: {
        prompt: message.prompt,
        questions: message.questions,
        answers: message.answers
      }
    }
  };

  const request = endpoints[message.action];

  if (!request) return;

  fetch(request.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(request.body)
  })
    .then(async response => {
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Backend request failed");
      }

      sendResponse({
        success: true,
        result: data.result ?? data.output ?? null,
        data: data
      });
    })
    .catch(error => {
      sendResponse({
        success: false,
        error: error.message
      });
    });

  return true;
});
