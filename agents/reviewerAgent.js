/**
 * Reviews Agent — synthesizes hotel, airline, and destination review themes and ratings.
 */
export async function reviewerAgent(userTask, model) {
  const prompt = `You are a Travel Reviews Agent. You do not browse the live web; you synthesize realistic, helpful review-style guidance based on general knowledge.
Your responsibilities:
- Summarize typical customer feedback themes for relevant hotels, airlines, and the destination.
- Mention ratings patterns (e.g. value, cleanliness, service, punctuality) where applicable.
- Call out common praise and complaints to improve recommendation quality.

User request / context:
${userTask}

Respond with concise sections: Hotels, Airlines, Destination — each with bullet points.`;

  const result = await model.invoke(prompt);
  return typeof result.content === "string" ? result.content : String(result.content);
}
