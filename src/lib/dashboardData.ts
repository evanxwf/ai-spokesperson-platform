export function getGreeting(): string {
    const hour = new Date().getHours()
    if (hour < 12) return '早上好'
    if (hour < 18) return '下午好'
    return '晚上好'
}

export function formatCurrentDate(): string {
    const now = new Date()
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const date = now.getDate()
    const day = weekdays[now.getDay()]
    return `${year}年${month}月${date}日 ${day}`
}
