// A round result keeps the interviewer's and the panel's notes in one `comments` string, joined by this.
export const COMMENT_SEPARATOR = '$#$%'

// Parts are not trimmed here so a field being typed in keeps its spaces; trim to display.
export const splitComments = (text) => {
  const [interviewer, ...panel] = String(text ?? '').split(COMMENT_SEPARATOR)
  return { interviewer, panel: panel.join(COMMENT_SEPARATOR) }
}

export const joinComments = (interviewer, panel) => {
  if (!interviewer && !panel) return null
  return panel ? `${interviewer ?? ''}${COMMENT_SEPARATOR}${panel}` : interviewer
}
