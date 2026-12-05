import { ElMessage } from 'element-plus'
import 'element-plus/es/components/message/style/css'

type MessageType = 'success' | 'info' | 'warning' | 'error'

/** 全站提示的统一出口，换实现只改这一处 */
export function showMessage(message: string, type: MessageType = 'info'): void {
  ElMessage({
    message,
    type,
    duration: 2400,
    grouping: true,
  })
}
