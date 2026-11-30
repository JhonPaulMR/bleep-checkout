# Preferências de Execução — Antigravity

Estas preferências complementam `.agents/rules/utf-rules.md` (sem revogar os portões obrigatórios de aprovação da spec, TDD, revisão independente por dois revisores e triagem de apontamentos bloqueantes):

1. **Dispensar o tutor entre tarefas:** durante o ciclo `/utf-task`, pule os passos do subagente `tutor` (modos `antes` e `passo`). O usuário revisa os conceitos e o diff por conta própria depois; só acione o `tutor` quando pedido explicitamente.
2. **Avanço automático entre tarefas:** com `spec.md` (`status: aprovada`) e `plan.md` aprovados, execute as tarefas do plano sequencialmente (uma por vez, com TDD e revisão paralela por `revisor-conformidade` e `revisor-codigo`). Sempre que ambos os revisores retornarem `APROVADO`, marque a tarefa como `- [x]` no `plan.md`, faça o commit (`tarefa N: ...`) e avance automaticamente para a próxima tarefa até o fechamento da documentação e o `auditor-final`.
   - **Só interrompa o usuário** quando houver apontamento bloqueante de revisor para triagem, bloqueio técnico/ambiental relevante (ex.: Docker/Postgres parado, estouro das 2 rodadas) ou portão obrigatório de aprovação de `spec.md`/`plan.md`.
3. **Push automático no fechamento + esqueleto do PR:** quando o `auditor-final` retornar `PRONTO PARA PR`, faça o `git push -u origin <branch>` automaticamente (sem abrir o PR — o usuário cria o PR) e entregue o esqueleto completo em Markdown seguindo `.github/pull_request_template.md`, contendo:
   - `Closes #<n>` preenchido;
   - na seção **"O que este PR faz e por quê"**, uma lista visível (fora de comentários HTML) de tópicos objetivos cobrindo **todas** as mudanças do PR (spec/plano, backend, frontend, testes, docs e eventuais arquivos auxiliares) para orientar o usuário a redigir a explicação completa com as próprias palavras (≥ 250 caracteres);
   - seção **"Apontamentos da revisão"** preenchida com os apontamentos aceitos e recusados (com justificativa) a partir de `specs/<NNN>-<slug>/reviews/tarefa-NN-decisoes-rN.md`.
4. **Orquestração com Swarm e escolha de modelo por dificuldade:** prefira usar o plugin/ferramenta **`swarm`** para orquestrar os agentes (implementação, revisões em paralelo e auditoria final), mantendo o isolamento entre quem implementa e quem revisa exigido por `.agents/rules/utf-rules.md`. Ao criar workers no Swarm, escolha o modelo adequado à dificuldade da tarefa (em vez de usar sempre o modelo mais pesado):
   - **Complexas / arquiteturais / auditoria crítica:** `gemini-4-neon-medium`
   - **Médias (implementação padrão, revisões, ajustes de UI/telas):** `gemini-4-hydrogen-medium`
   - **Fáceis / simples (serviços pequenos, ajustes pontuais, verificações rápidas):** `gemini-4-hydrogen-low` ou `gemini-3.8-flash-medium`
