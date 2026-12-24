package me.samirajaj.notrace

// Fixed expressions operate only on already captured, folded text. Never parse codes or follow links.
internal fun kindSql(chat: Boolean): String {
    val body = if (chat) "m.terms" else "(n.author || ' ' || n.terms)"
    val fallback = if (chat) "chats" else "other"
    return """CASE
        WHEN $body GLOB '*[0-9][0-9][0-9][0-9]*' AND (
            instr($body,'verification code') OR instr($body,'one-time') OR instr($body,'otp')
            OR instr($body,'رمز التحقق') OR instr($body,'رمز الدخول') OR instr($body,'رمز التاكيد')) THEN 'codes'
        WHEN instr($body,'خصم مبلغ') OR instr($body,'رصيدك') OR instr($body,'تحويل مبلغ')
            OR instr($body,'debited') OR instr($body,'payment received') THEN 'payments'
        WHEN instr($body,'out for delivery') OR instr($body,'shipped') OR instr($body,'شحنتك')
            OR instr($body,'طلبك') THEN 'orders'
        WHEN n.category='email' THEN 'mail'
        WHEN n.category IN ('sys','service','progress') THEN 'system'
        ELSE '$fallback' END"""
}
