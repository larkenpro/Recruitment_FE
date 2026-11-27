import { Checkbox, Input, Modal } from 'antd'

// Delete confirmation that stays disabled until `phrase` is typed exactly. An `option` label adds an unticked
// checkbox; onOk receives whether it was ticked.
export default function confirmByTyping({ title, content, phrase, option, onOk }) {
  let typed = ''
  let ticked = false
  const modal = Modal.confirm({
    centered: true,
    title,
    okText: 'Delete',
    okButtonProps: { danger: true, disabled: true },
    content: (
      <>
        <p>{content}</p>
        {option && <p><Checkbox onChange={(e) => { ticked = e.target.checked }}>{option}</Checkbox></p>}
        <p>Type <strong>{phrase}</strong> to confirm.</p>
        <Input autoFocus onChange={(e) => {
          typed = e.target.value
          modal.update({ okButtonProps: { danger: true, disabled: typed.trim() !== phrase } })
        }} />
      </>
    ),
    onOk: () => onOk(ticked),
  })
}
