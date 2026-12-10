/** 셸에 그대로 붙여 넣어도 한 인자로 남게 감싼다. 공백·따옴표 같은 것이 있을 때만 감싼다. */
export function shellArg(value) {
  const text = String(value ?? '')
  if (text === '') return "''"
  return /^[\w./-]+$/.test(text) ? text : `'${text.replace(/'/g, `'\\''`)}'`
}
