
(() => {
  if (window.factGuardLoaded) return;
  window.factGuardLoaded = true;

  const COLORS = {
    error: "#ef4444",
    warn: "#f59e0b",
    info: "#3b82f6"
  };

  let currentPrompt = "";
  let currentQuestions = [];

  function findChatGPTInput() {
    return (
      document.querySelector("#prompt-textarea") ||
      document.querySelector('[contenteditable="true"]')
    );
  }

  function createElement(tag, styles = {}, text = "") {
    const element = document.createElement(tag);
    Object.assign(element.style, styles);

    if (text !== "") {
      element.textContent = text;
    }

    return element;
  }

  // Send requests through the extension background worker
  async function sendRequest(action, payload) {
    const response = await chrome.runtime.sendMessage({
      action,
      ...payload
    });

    if (!response || !response.success) {
      throw new Error(response?.error || "Request failed.");
    }

    return response;
  }

  // Safely display messages inside the panel
  function showMessage(message, isError = false) {
    const panel = document.getElementById("factguard-panel");
    if (!panel) return;

    const messageBox = createElement("div", {
      background: "#242424",
      color: isError ? "#ff8585" : "#ddd",
      padding: "12px",
      borderRadius: "8px",
      marginTop: "12px",
      fontSize: "13px",
      lineHeight: "1.5",
      whiteSpace: "pre-wrap"
    }, message);

    panel.appendChild(messageBox);
  }

  // Parse PromptScore output
  function parsePromptScore(raw) {
    const lines = raw.split(/\r?\n/);

    const scoreMatch = raw.match(/Overall\s+(\d+)\/100/i);

    const countsMatch = raw.match(
      /Score\s+\d+\/100\s*[—-]\s*(\d+)\s+errors?,\s*(\d+)\s+warnings?,\s*(\d+)\s+info/i
    );

    const data = {
      score: scoreMatch ? Number(scoreMatch[1]) : null,
      errors: countsMatch ? Number(countsMatch[1]) : 0,
      warnings: countsMatch ? Number(countsMatch[2]) : 0,
      info: countsMatch ? Number(countsMatch[3]) : 0,
      categories: [],
      findings: []
    };

    let inCategories = false;
    let currentFinding = null;

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed === "Categories") {
        inCategories = true;
        continue;
      }

      if (trimmed === "Findings") {
        inCategories = false;
        continue;
      }

      if (inCategories) {
        const match = trimmed.match(
          /^([a-z-]+)\s+(\d+)\/100(?:\s+\((\d+)\s+rules?\))?/i
        );

        if (match) {
          data.categories.push({
            name: match[1],
            score: Number(match[2]),
            rules: match[3] ? Number(match[3]) : null
          });
        }
      }

      const findingMatch = trimmed.match(
        /^(error|warn|info)\s+([a-z0-9-]+)\s+(.*)$/i
      );

      if (findingMatch) {
        if (currentFinding) {
          data.findings.push(currentFinding);
        }

        currentFinding = {
          severity: findingMatch[1].toLowerCase(),
          rule: findingMatch[2],
          description: findingMatch[3],
          details: []
        };

        continue;
      }

      if (
        currentFinding &&
        trimmed &&
        !/^\d+\s+rules?\s+passed/i.test(trimmed)
      ) {
        currentFinding.details.push(trimmed);
      }
    }

    if (currentFinding) {
      data.findings.push(currentFinding);
    }

    return data;
  }

  // Create the FactGuard panel
  function createPanel() {
    let panel = document.getElementById("factguard-panel");

    if (panel) {
      panel.replaceChildren();
      return panel;
    }

    panel = createElement("div");

    panel.id = "factguard-panel";

    Object.assign(panel.style, {
      position: "fixed",
      top: "75px",
      right: "20px",
      width: "460px",
      maxWidth: "calc(100vw - 30px)",
      maxHeight: "82vh",
      overflowY: "auto",
      background: "#171717",
      color: "#ffffff",
      border: "1px solid #444",
      borderRadius: "14px",
      padding: "20px",
      zIndex: "999999",
      boxShadow: "0 10px 35px rgba(0,0,0,0.5)",
      fontFamily: "Arial, sans-serif",
      boxSizing: "border-box"
    });

    document.body.appendChild(panel);

    return panel;
  }

  function addHeader(panel) {
    const header = createElement("div", {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "20px"
    });

    const title = createElement(
      "strong",
      { fontSize: "18px" },
      "FactGuard AI"
    );

    const close = createElement(
      "button",
      {
        background: "transparent",
        color: "white",
        border: "none",
        fontSize: "22px",
        cursor: "pointer"
      },
      "×"
    );

    close.addEventListener("click", () => panel.remove());

    header.append(title, close);
    panel.appendChild(header);
  }

  // Render PromptScore dashboard
  function showDashboard(raw) {
    if (typeof raw !== "string") {
      console.error("Unexpected PromptScore response:", raw);
      raw = "Invalid response received from backend.";
    }

    const data = parsePromptScore(raw);
    const panel = createPanel();

    addHeader(panel);

    const scoreCard = createElement("div", {
      background: "#242424",
      padding: "18px",
      borderRadius: "10px",
      marginBottom: "15px"
    });

    scoreCard.append(
      createElement(
        "div",
        { color: "#aaa", fontSize: "13px" },
        "OVERALL PROMPT SCORE"
      ),
      createElement(
        "div",
        {
          fontSize: "38px",
          fontWeight: "bold",
          margin: "8px 0"
        },
        data.score === null ? "Unavailable" : `${data.score}/100`
      )
    );

    const track = createElement("div", {
      height: "9px",
      background: "#444",
      borderRadius: "10px",
      overflow: "hidden"
    });

    track.appendChild(createElement("div", {
      height: "100%",
      width: `${data.score ?? 0}%`,
      background:
        data.score >= 70 ? "#22c55e" :
        data.score >= 40 ? "#f59e0b" : "#ef4444",
      borderRadius: "10px"
    }));

    scoreCard.appendChild(track);
    panel.appendChild(scoreCard);

    // Error, warning and information counts
    const counts = createElement("div", {
      display: "grid",
      gridTemplateColumns: "repeat(3, 1fr)",
      gap: "8px",
      marginBottom: "20px"
    });

    [
      ["Errors", data.errors, COLORS.error],
      ["Warnings", data.warnings, COLORS.warn],
      ["Info", data.info, COLORS.info]
    ].forEach(([label, count, color]) => {
      const card = createElement("div", {
        background: "#242424",
        borderRadius: "8px",
        padding: "12px",
        textAlign: "center"
      });

      card.append(
        createElement("div", {
          fontSize: "23px",
          fontWeight: "bold",
          color
        }, String(count)),
        createElement("div", {
          fontSize: "12px",
          color: "#aaa",
          marginTop: "4px"
        }, label)
      );

      counts.appendChild(card);
    });

    panel.appendChild(counts);

    // Category scores
    panel.appendChild(createElement(
      "h3",
      { fontSize: "15px", margin: "0 0 12px" },
      "Category Scores"
    ));

    data.categories.forEach(category => {
      const row = createElement("div", {
        marginBottom: "13px"
      });

      const labels = createElement("div", {
        display: "flex",
        justifyContent: "space-between",
        fontSize: "13px",
        marginBottom: "6px"
      });

      labels.append(
        createElement("span", {},
          category.name.replace(/-/g, " ")
        ),
        createElement("strong", {},
          `${category.score}/100`
        )
      );

      const barTrack = createElement("div", {
        height: "6px",
        background: "#444",
        borderRadius: "10px",
        overflow: "hidden"
      });

      barTrack.appendChild(createElement("div", {
        height: "100%",
        width: `${category.score}%`,
        background: "#3b82f6",
        borderRadius: "10px"
      }));

      row.append(labels, barTrack);
      panel.appendChild(row);
    });

    // Findings
    panel.appendChild(createElement(
      "h3",
      { fontSize: "15px", margin: "22px 0 12px" },
      `Findings (${data.findings.length})`
    ));

    data.findings.forEach(finding => {
      const details = document.createElement("details");

      Object.assign(details.style, {
        background: "#242424",
        borderRadius: "8px",
        marginBottom: "9px",
        padding: "12px",
        borderLeft: `4px solid ${COLORS[finding.severity]}`
      });

      const summary = document.createElement("summary");
      summary.style.cssText =
        "cursor:pointer;font-size:13px;font-weight:600;line-height:1.5";

      summary.textContent =
        `${finding.severity.toUpperCase()} · ${finding.rule}`;

      const description = createElement("p", {
        color: "#ddd",
        fontSize: "13px",
        lineHeight: "1.5",
        margin: "12px 0 8px"
      }, finding.description);

      const extra = createElement("div", {
        color: "#bbb",
        fontSize: "12px",
        lineHeight: "1.6",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere"
      }, finding.details.join("\n"));

      details.append(summary, description, extra);
      panel.appendChild(details);
    });

    if (!data.findings.length) {
      panel.appendChild(createElement(
        "p",
        { color: "#aaa", fontSize: "13px" },
        "No findings could be parsed."
      ));
    }

    const rawDetails = document.createElement("details");
    rawDetails.style.marginTop = "18px";

    const rawSummary = document.createElement("summary");
    rawSummary.textContent = "View raw PromptScore output";
    rawSummary.style.cursor = "pointer";

    const rawText = createElement("pre", {
      whiteSpace: "pre-wrap",
      overflowWrap: "anywhere",
      fontSize: "11px",
      color: "#aaa",
      background: "#242424",
      padding: "10px",
      borderRadius: "8px",
      maxHeight: "250px",
      overflowY: "auto"
    }, raw);

    rawDetails.append(rawSummary, rawText);
    panel.appendChild(rawDetails);

    return panel;
  }

  // Extract the question data returned by the backend
  function getQuestionPayload(response) {
    const payload = response.data ?? response;

    if (Array.isArray(payload.questions)) {
      return payload;
    }

    if (payload.data && Array.isArray(payload.data.questions)) {
      return payload.data;
    }

    throw new Error(
      "The questions endpoint did not return a questions array."
    );
  }

  function createQuestionGroup(question, index) {
    const questionId = String(question.id ?? `question-${index}`);
    const group = createElement("div", {
      background: "#242424",
      padding: "13px",
      borderRadius: "9px",
      marginBottom: "12px"
    });

    group.appendChild(createElement(
      "label",
      {
        display: "block",
        fontSize: "13px",
        fontWeight: "600",
        marginBottom: "10px",
        lineHeight: "1.5"
      },
      `${index + 1}. ${question.question || question.text || "Please provide more information"}${question.required ? " *" : ""}`
    ));

    const type = String(question.type || "text").toLowerCase();

    if (type === "mcq") {
      const optionContainer = createElement("div", {
        display: "flex",
        flexDirection: "column",
        gap: "8px"
      });

      optionContainer.dataset.questionId = questionId;

      (question.options || []).forEach(option => {
        const optionButton = createElement(
          "button",
          {
            display: "block",
            width: "100%",
            padding: "12px",
            textAlign: "left",
            background: "#171717",
            color: "#eee",
            border: "1px solid #555",
            borderRadius: "8px",
            cursor: "pointer",
            fontSize: "14px"
          },
          "○  " + String(option)
        );

        optionButton.type = "button";
        optionButton.dataset.option = String(option);
        optionButton.dataset.selected = "false";

        optionButton.addEventListener("click", () => {
          optionContainer.querySelectorAll("button").forEach(button => {
            button.dataset.selected = "false";
            button.style.background = "#171717";
            button.style.borderColor = "#555";
            button.style.color = "#eee";
            button.textContent = "○  " + button.dataset.option;
          });

          optionButton.dataset.selected = "true";
          optionButton.style.background = "#1e3a5f";
          optionButton.style.borderColor = "#3b82f6";
          optionButton.style.color = "#ffffff";
          optionButton.textContent = "●  " + String(option);
        });

        optionContainer.appendChild(optionButton);
      });

      group.appendChild(optionContainer);
    } else if (type === "textarea") {
      const textarea = document.createElement("textarea");
      textarea.name = questionId;
      textarea.rows = 3;
      textarea.placeholder = question.placeholder || "Enter your answer...";
      textarea.style.cssText = `
        width:100%;
        box-sizing:border-box;
        padding:10px;
        border-radius:7px;
        border:1px solid #555;
        background:#171717;
        color:white;
        resize:vertical;
        font-size:13px;
      `;
      textarea.required = Boolean(question.required);
      group.appendChild(textarea);
    } else {
      const input = document.createElement("input");
      input.type = "text";
      input.name = questionId;
      input.placeholder = question.placeholder || "Enter your answer...";
      input.style.cssText = `
        width:100%;
        box-sizing:border-box;
        padding:10px;
        border-radius:7px;
        border:1px solid #555;
        background:#171717;
        color:white;
        font-size:13px;
      `;
      input.required = Boolean(question.required);
      group.appendChild(input);
    }

    return group;
  }

  function collectQuestionAnswers(form) {
    const answers = {};

    currentQuestions.forEach((question, index) => {
      const questionId = String(question.id ?? `question-${index}`);
      const type = String(question.type || "text").toLowerCase();

      if (type === "mcq") {
        const container = form.querySelector(
          `[data-question-id="${CSS.escape(questionId)}"]`
        );
        const selected = container?.querySelector(
          'button[data-selected="true"]'
        );
        answers[questionId] = selected ? selected.dataset.option : "";
      } else {
        const field = form.querySelector(
          `[name="${CSS.escape(questionId)}"]`
        );
        answers[questionId] = field ? field.value.trim() : "";
      }
    });

    return answers;
  }

  // Render adaptive questions
  function renderQuestions(payload) {
    const panel = document.getElementById("factguard-panel");
    if (!panel) return;

    currentQuestions = payload.questions;

    const section = createElement("div", {
      marginTop: "24px",
      borderTop: "1px solid #444",
      paddingTop: "18px"
    });

    section.appendChild(createElement(
      "h3",
      { fontSize: "17px", margin: "0 0 8px" },
      "Refine Your Prompt"
    ));

    if (payload.intro) {
      section.appendChild(createElement(
        "p",
        {
          color: "#aaa",
          fontSize: "13px",
          lineHeight: "1.5",
          marginBottom: "16px"
        },
        payload.intro
      ));
    }

    const form = document.createElement("form");

    currentQuestions.forEach((question, index) => {
      form.appendChild(createQuestionGroup(question, index));
    });

    const refineButton = createElement(
      "button",
      {
        width: "100%",
        padding: "12px",
        background: "#2563eb",
        color: "white",
        border: "none",
        borderRadius: "8px",
        cursor: "pointer",
        fontSize: "14px",
        fontWeight: "600",
        marginTop: "5px"
      },
      "Generate Refined Prompt"
    );

    refineButton.type = "submit";
    form.appendChild(refineButton);

    form.addEventListener("submit", async event => {
      event.preventDefault();

      const answers = collectQuestionAnswers(form);
      const missingRequired = currentQuestions.some((question, index) => {
        if (!question.required) return false;

        const id = String(question.id ?? `question-${index}`);
        return !answers[id];
      });

      if (missingRequired) {
        showMessage("Please answer all required questions.", true);
        return;
      }

      if (!form.reportValidity()) return;

      refineButton.disabled = true;
      refineButton.textContent = "Refining your prompt...";

      try {
        const response = await sendRequest("REFINE_PROMPT", {
          prompt: currentPrompt,
          questions: currentQuestions,
          answers
        });

        const refinedPrompt =
          response.data?.refinedPrompt ??
          response.refinedPrompt;

        if (typeof refinedPrompt !== "string" || !refinedPrompt.trim()) {
          throw new Error(
            "The backend did not return a refined prompt."
          );
        }

        showRefinedPrompt(refinedPrompt);

      } catch (error) {
        console.error("FactGuard refinement error:", error);
        showMessage(error.message, true);

      } finally {
        refineButton.disabled = false;
        refineButton.textContent = "Generate Refined Prompt";
      }
    });

    section.appendChild(form);
    panel.appendChild(section);
  }

  // Display refined prompt and copy option
  function showRefinedPrompt(refinedPrompt) {
    const panel = document.getElementById("factguard-panel");
    if (!panel) return;

    const section = createElement("div", {
      marginTop: "22px",
      borderTop: "1px solid #444",
      paddingTop: "18px"
    });

    section.appendChild(createElement(
      "h3",
      { fontSize: "17px", margin: "0 0 12px" },
      "Your Refined Prompt"
    ));

    const output = createElement("pre", {
      whiteSpace: "pre-wrap",
      overflowWrap: "anywhere",
      background: "#242424",
      padding: "13px",
      borderRadius: "8px",
      color: "#e5e5e5",
      fontSize: "13px",
      lineHeight: "1.6",
      maxHeight: "300px",
      overflowY: "auto"
    }, refinedPrompt);

    const actions = createElement("div", {
      display: "flex",
      gap: "8px",
      marginTop: "12px"
    });

    const copyButton = createElement(
      "button",
      {
        flex: "1",
        padding: "11px",
        background: "#2563eb",
        color: "white",
        border: "none",
        borderRadius: "8px",
        cursor: "pointer",
        fontWeight: "600"
      },
      "Copy Refined Prompt"
    );

    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(refinedPrompt);
        copyButton.textContent = "Copied!";
      } catch (error) {
        showMessage("Could not copy automatically. Select the prompt text and copy it manually.", true);
      }
    });

    const insertButton = createElement(
      "button",
      {
        flex: "1",
        padding: "11px",
        background: "#333",
        color: "white",
        border: "1px solid #555",
        borderRadius: "8px",
        cursor: "pointer",
        fontWeight: "600"
      },
      "Insert into ChatGPT"
    );

    insertButton.addEventListener("click", () => {
      const input = findChatGPTInput();

      if (!input) {
        showMessage("Could not find the ChatGPT input box.", true);
        return;
      }

      input.focus();

      if (input.isContentEditable) {
        const selection = window.getSelection();
        const range = document.createRange();

        range.selectNodeContents(input);
        selection.removeAllRanges();
        selection.addRange(range);

        document.execCommand("insertText", false, refinedPrompt);

      } else {
        const setter = Object.getOwnPropertyDescriptor(
          HTMLTextAreaElement.prototype,
          "value"
        )?.set;

        if (setter) {
          setter.call(input, refinedPrompt);
        } else {
          input.value = refinedPrompt;
        }

        input.dispatchEvent(new Event("input", { bubbles: true }));
      }

      insertButton.textContent = "Inserted!";
    });

    actions.append(copyButton, insertButton);
    section.append(output, actions);
    panel.appendChild(section);
  }

  // Generate questions after PromptScore analysis
  async function generateQuestions() {
    showMessage("Preparing questions based on your prompt...");

    try {
      const response = await sendRequest("GENERATE_QUESTIONS", {
        prompt: currentPrompt,
        scoreOutput: window.factGuardScoreOutput
      });

      const payload = getQuestionPayload(response);

      if (!payload.questions.length) {
        showMessage("No additional questions were generated.");
        return;
      }

      renderQuestions(payload);

    } catch (error) {
      console.error("FactGuard question error:", error);
      showMessage(
        `Could not generate questions: ${error.message}`,
        true
      );
    }
  }

  // Main button
  function addFactGuardButton() {
    const inputBox = findChatGPTInput();

    if (!inputBox) return;

    if (document.getElementById("factguard-button")) return;

    const button = createElement(
      "button",
      {
        display: "inline-block",
        margin: "5px 0",
        padding: "5px 9px",
        background: "#2563eb",
        color: "#fff",
        border: "none",
        borderRadius: "6px",
        cursor: "pointer",
        fontSize: "11px",
        fontWeight: "500",
        width: "auto",
        lineHeight: "1.3"
      },
      "FactGuard"
    );

    button.id = "factguard-button";

    button.addEventListener("click", async () => {
      const currentInput = findChatGPTInput();

      currentPrompt =
        currentInput?.innerText ||
        currentInput?.value ||
        "";

      if (!currentPrompt.trim()) {
        const panel = createPanel();
        addHeader(panel);
        showMessage("Please enter a prompt first.", true);
        return;
      }

      button.disabled = true;
      button.textContent = "Analyzing...";

      try {
        const response = await sendRequest("ANALYZE_PROMPT", {
          prompt: currentPrompt,
          model: "claude"
        });

        const result =
          response.result ??
          response.data?.result ??
          response.data?.output;

        if (typeof result !== "string") {
          console.error("Unexpected analysis response:", response);
          throw new Error(
            "Backend did not return PromptScore text."
          );
        }

        window.factGuardScoreOutput = result;

        showDashboard(result);

        // Automatically generate adaptive questions
        await generateQuestions();

      } catch (error) {
        console.error("FactGuard error:", error);

        const panel = createPanel();
        addHeader(panel);
        showMessage(error.message, true);

      } finally {
        button.disabled = false;
        button.textContent = "FactGuard";
      }
    });

    inputBox.parentElement.appendChild(button);
  }

  // Observe ChatGPT's dynamically loaded interface
  const observer = new MutationObserver(() => {
    addFactGuardButton();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  addFactGuardButton();
})();
