# Exercício 8 — Dois grupos no mesmo Stream

**Resposta:** crie dois grupos no mesmo stream: `email` e `auditoria`. Cada grupo mantém seu próprio cursor; portanto, cada um recebe todas as mensagens. Consumidores diferentes dentro do mesmo grupo repartem entre si as mensagens novas, lidas com ID `>`.

Confirme cada item com `XACK` no grupo correspondente. Para demonstrar, publique quatro eventos, leia-os com dois consumidores do grupo `email` e também com um consumidor do grupo `auditoria`: o primeiro grupo divide os quatro entre os dois consumidores, e auditoria recebe os quatro.

**Demonstração:** [demo.js](../08-streams/demo.js).
