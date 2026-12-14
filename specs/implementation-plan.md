# Plano de implementação do Arena Fut Amigos

## Objetivo e base do plano

- **Objetivo:** implementar o Arena Fut Amigos como aplicação estática no GitHub Pages, com dados e serviços do Supabase.
- **Especificações usadas:** [README.md](../README.md), [AGENTS.md](../AGENTS.md) e [specs/spec.md](spec.md).
- **Prontidão:** parcialmente bloqueado.
- **Limite:** não criar identidade visual, catálogo, escudos, credenciais, contas, cobranças ou regras não aprovadas.

## Bloqueadores principais

1. Definir stack e ferramentas de frontend, testes e build.
2. Confirmar configurações gratuitas do Supabase, upload de imagens e geração de PDF.
3. Receber identidades das contas globais e regras completas dos editores.
4. Aprovar o alcance do limite de dez campeonatos.
5. Aprovar correção de placares, reabertura e histórico.
6. Receber catálogo inicial, escudos, formatos de imagem e identidade visual.

A implementação não deve começar até que os bloqueadores 1 e 2 tenham alternativas gratuitas verificadas.

## Decisões da Fase 1

- Front-end: HTML, CSS e JavaScript sem framework.
- PDF: Print-to-PDF no navegador.
- Supabase: projeto único com configuração separada por ambiente.
- Publicação: GitHub Pages deste repositório.
- O projeto ainda não possui URL pública, chave pública anônima, identidades, catálogo ou identidade visual oficiais.

## Resumo da sequência

**Decisões técnicas -> fundações -> regras de competição -> dados e autenticação -> interface -> estados administrativos e PDF -> testes integrados.**

As fases 2 e 3 podem ser planejadas em paralelo depois de existirem contratos estáveis, mas não devem editar os mesmos contratos sem coordenação.

## Fase 1 - Contratos e fundações técnicas

### Resultado esperado

Projeto inicial executável e arquitetura definida.

### Tarefas

1. Aprovar stack, build, publicação, roteamento e testes.
2. Criar contratos de ambiente, banco, autenticação, catálogo e escudos.
3. Confirmar limites gratuitos e configurar ambientes separados.

### Responsável e skills

- **Responsável:** agente `desenvolvedor`.
- **Skills:** `desenvolvimento-orientado-por-especificacao`.

### Dependências

- Decisões humanas pendentes da seção 12 de [specs/spec.md](spec.md).

### Entregável

- Projeto estático executável.
- Contratos técnicos documentados.
- Configuração separada por ambiente.
- Registro explícito de decisões pendentes.

### Critérios de conclusão

- Build estático confirmado.
- Ambientes separados definidos.
- Nenhum recurso pago ou credencial secreta introduzido.
- Contratos documentados sem inventar dados externos.

### Prompt de execução

```text
Implemente a tarefa “Contratos e fundações técnicas” neste repositório.

Fontes e contexto:
- Especificação: specs/spec.md, seções 2 e 12.
- Instruções: leia README.md e AGENTS.md antes de editar.
- Dependências: stack, domínio, limite gratuito, ambientes e biblioteca de PDF ainda não definidos.

O que construir:
- Confirmar a stack mínima aprovada antes de criar código ou scripts.
- Definir estrutura executável do frontend estático.
- Preparar contratos para Supabase, autenticação, banco, Storage e ambientes.
- Documentar decisões pendentes e limitações gratuitas sem presumi-las.

Critérios de aceitação:
- O projeto pode ser publicado como aplicação estática no GitHub Pages.
- Configuração por ambiente não expõe segredos.
- Todo recurso depende de opção gratuita confirmada.
- Nenhum catálogo, conta ou identidade visual definitiva é presumido.

Agentes e skills recomendados:
- Desenvolvimento - agente: desenvolvedor; skill: desenvolvimento-orientado-por-especificacao.
- Testes - agente: engenheiro-de-testes; skill: engenharia-de-testes.
- Revisão - agente: desenvolvedor em auto-revisão; skill: revisao-de-codigo.
- Documentação - agente: desenvolvedor; nenhuma skill adicional identificada.

Procedimento:
1. Leia AGENTS.md, README.md e specs/spec.md.
2. Identifique somente a stack necessária para os requisitos já aprovados.
3. Pare e reporte qualquer decisão ou confirmação externa ainda necessária.
4. Implemente somente após os pré-requisitos técnicos terem sido aprovados.
5. Execute verificações disponíveis e registre comandos e resultados reais.
6. Atualize a documentação afetada e relacione decisões pendentes.

Relato final:
- Liste arquivos alterados.
- Liste critérios atendidos.
- Liste testes e resultados reais.
- Liste achados de revisão.
- Liste documentação atualizada.
- Liste bloqueios restantes.
```

## Fase 2 - Motor de regras do campeonato

### Resultado esperado

Cálculo determinístico de pontos corridos, grupos, mata-mata e híbridos.

### Tarefas

1. Implementar pontos, desempates e mini-classificação.
2. Implementar distribuição de grupos e cruzamentos.
3. Implementar chaves, folgas e disputa pelo terceiro lugar.
4. Implementar reconciliação após salvar ou corrigir resultados.

### Responsável e skills

- **Responsável:** agente `desenvolvedor`.
- **Skills:** `desenvolvimento-orientado-por-especificacao` e `engenharia-de-testes`.

### Dependências

- Estruturas e contratos definidos na Fase 1.

### Entregável

- Módulo testável de regras de competição.
- Funções determinísticas para classificação e estrutura de chave.
- Testes dos limites e cenários descritos na especificação.

### Critérios de conclusão

- Todos os cenários da seção 13 cobertos por testes aplicáveis.
- Nenhum cálculo simula prorrogação ou pênaltis.
- Correções deixam classificação e chave consistentes.

### Prompt de execução

```text
Implemente a tarefa “Motor determinístico de regras” neste repositório.

Fontes e contexto:
- Especificação: specs/spec.md, seções 5, 7 e 13.
- Instruções: leia AGENTS.md e README.md antes de editar.
- Dependências: contratos técnicos e modelo de dados da Fase 1.

O que construir:
- Pontos corridos com partida única e ida e volta.
- Desempates, grupos, sorteio equilibrado, mata-mata e cruzamentos híbridos.
- Separação entre placar da partida e placar de pênaltis.
- Centralização dos cálculos em módulo testável.

Critérios de aceitação:
- Cobrir mínimos, totais altos, empates persistentes e potências de dois.
- Respeitar os cruzamentos A-D e A-H.
- Gerar folgas e disputa pelo terceiro lugar conforme a especificação.
- Atualizar classificação e chave após resultados válidos.
- Rejeitar placares inválidos.

Agentes e skills recomendados:
- Desenvolvimento - agente: desenvolvedor; skill: desenvolvimento-orientado-por-especificacao.
- Testes - agente: engenheiro-de-testes; skill: engenharia-de-testes.
- Revisão - agente: desenvolvedor em auto-revisão; skill: revisao-de-codigo.
- Documentação - agente: desenvolvedor; nenhuma skill adicional identificada.

Procedimento:
1. Inspecione instruções e código relacionado.
2. Implemente módulos determinísticos separando regras de persistência.
3. Derive testes dos critérios das seções 5, 7 e 13.
4. Execute somente verificações disponíveis no ambiente confirmado.
5. Corrija falhas acionáveis e revise divergências de especificação.
6. Documente apenas contratos e decisões realmente implementados.

Relato final:
- Liste arquivos alterados.
- Liste critérios atendidos.
- Liste testes e resultados reais.
- Liste achados de revisão.
- Liste documentação atualizada.
- Liste bloqueios restantes.
```

## Fase 3 - Dados, autenticação e permissões

### Resultado esperado

Catálogo público, operações protegidas e políticas de acesso.

### Tarefas

1. Modelar campeonatos, partidas, times, escudos e responsabilidades.
2. Integrar Supabase Auth e Google.
3. Implementar matriz de visitantes, responsáveis, editores e contas globais.
4. Configurar Storage e importação preparada para dados futuros.

### Responsável e skills

- **Responsável:** agente `desenvolvedor`.
- **Skills:** `desenvolvimento-orientado-por-especificacao` e `engenharia-de-testes`.

### Dependências

- Fases 1 e 2.
- Identidades globais e regras completas dos editores.

### Entregável

- Esquema e políticas de dados.
- Autenticação Google configurada.
- Controle por papel e identidade estável.
- Contrato de importação futura.

### Critérios de conclusão

- Anônimo consulta dados públicos.
- Operações protegidas são negadas sem autorização adequada.
- Credenciais não entram no frontend ou no repositório.
- Catálogo padrão e times personalizados estão isolados.

### Prompt de execução

```text
Implemente a tarefa “Dados, autenticação e permissões” neste repositório.

Fontes e contexto:
- Especificação: specs/spec.md, seções 3, 6 e 12.
- Instruções: leia AGENTS.md e README.md antes de editar.
- Dependências: confirmação da stack, configuração oficial do Supabase e identidades dos responsáveis externos.

O que construir:
- Modelos e políticas para dados públicos e operações administrativas.
- Integração com autenticação Google pelo Supabase.
- Controle pelo papel autorizado e pela identidade estável da conta.
- Separação de catálogo padrão, times personalizados e escudos.
- Contratos para importação futura de dados externos.

Critérios de aceitação:
- Visitante acessa conteúdo público sem sessão.
- Ação protegida solicita login ou é negada.
- Conta não autorizada não modifica campeonato alheio.
- Catálogo padrão permanece após remoção de campeonato.
- Times personalizados são removidos junto ao campeonato.
- Nenhuma credencial secreta é armazenada no frontend ou repositório.

Agentes e skills recomendados:
- Desenvolvimento - agente: desenvolvedor; skill: desenvolvimento-orientado-por-especificacao.
- Testes - agente: engenheiro-de-testes; skill: engenharia-de-testes.
- Revisão - agente: desenvolvedor em auto-revisão; skill: revisao-de-codigo.
- Documentação - agente: desenvolvedor; nenhuma skill adicional identificada.

Procedimento:
1. Leia os requisitos de segurança e inspecione o código existente.
2. Implemente validações no backend ou pelas políticas equivalentes.
3. Teste anônimo, responsável, editor autorizado, não autorizado e conta global.
4. Teste uploads válidos e inválidos e limites documentados.
5. Pare diante de identidades, regras ou confirmações gratuitas não fornecidas.
6. Atualize documentação afetada e registre bloqueios reais.

Relato final:
- Liste arquivos alterados.
- Liste critérios atendidos.
- Liste testes e resultados reais.
- Liste achados de revisão.
- Liste documentação atualizada.
- Liste bloqueios restantes.
```

## Fase 4 - Interface principal e criação de campeonatos

### Resultado esperado

Fluxo público e administrativo utilizável em celular e desktop.

### Tarefas

1. Implementar página inicial, tema claro e página Regras.
2. Implementar seleção de formato e times.
3. Implementar criação, resumo, partidas, tabelas e chave.
4. Implementar navegação responsiva e estados vazio, erro e carregamento.

### Responsável e skills

- **Responsável:** agente `designer-de-interface`, com integração pelo agente `desenvolvedor`.
- **Skills:** `revisao-de-design-de-interface` e `desenvolvimento-orientado-por-especificacao`.

### Dependências

- Fases 2 e 3.

### Entregável

- Fluxos públicos e protegidos utilizáveis.
- Interface responsiva.
- Estados de interface necessários à navegação.

### Critérios de conclusão

- Visitante navega sem login.
- Nome vazio impede criação.
- Visualizações públicas correspondem ao formato.
- Mobile mantém acesso às ações essenciais.
- Foco, teclado e feedback estão utilizáveis.

### Prompt de execução

```text
Implemente a tarefa “Interface principal e criação de campeonatos” neste repositório.

Fontes e contexto:
- Especificação: specs/spec.md, seções 4, 8 e 11.
- Instruções: leia AGENTS.md e README.md antes de editar.
- Dependências: motor de regras, dados e autenticação definidos nas fases anteriores.

O que construir:
- Página inicial, tema, Regras e navegação.
- Fluxo de criação, seleção de times, revisão e confirmação.
- Resumo, próximos jogos, resultados, tabelas, grupos e chave conforme o formato.

Critérios de aceitação:
- Campeonato em andamento aparece antes dos encerrados.
- Cartões mostram nome, formato, situação e quantidade de times.
- Formato sem mata-mata não exibe chave.
- Tema claro é o padrão e a preferência persiste quando compatível.
- Conteúdo continua acessível em celular e desktop.

Agentes e skills recomendados:
- Desenvolvimento - agente: desenvolvedor; skill: desenvolvimento-orientado-por-especificacao.
- Interface - agente: designer-de-interface; skill: revisao-de-design-de-interface.
- Testes - agente: engenheiro-de-testes; skill: engenharia-de-testes.
- Revisão - agente: desenvolvedor em auto-revisão; skill: revisao-de-codigo.
- Documentação - agente: desenvolvedor; nenhuma skill adicional identificada.

Procedimento:
1. Inspecione componentes e padrões existentes antes de criar novos.
2. Preserve os limites visuais e o comportamento aprovados.
3. Implemente estados vazios, sucesso e erro.
4. Teste teclado, foco, texto essencial e layouts móvel e desktop.
5. Não introduza identidade visual definitiva sem dados oficiais.
6. Corrija achados aplicáveis e documente mudanças visíveis.

Relato final:
- Liste arquivos alterados.
- Liste critérios atendidos.
- Liste testes e resultados reais.
- Liste achados de revisão.
- Liste documentação atualizada.
- Liste bloqueios restantes.
```

## Fase 5 - Ciclo administrativo, PDF e limite de campeonatos

### Resultado esperado

Encerrar, reabrir, remover, gerar PDF e aplicar limite máximo.

### Tarefas

1. Implementar encerramento, reabertura e remoção conforme decisões aprovadas.
2. Implementar geração e download de PDF.
3. Implementar contagem e remoção automática após definir o alcance.
4. Registrar decisões pendentes sem presumir comportamento humano.

### Responsável e skills

- **Responsável:** agente `desenvolvedor`.
- **Skills:** `desenvolvimento-orientado-por-especificacao` e `engenharia-de-testes`.

### Dependências

- Decisões pendentes das seções 4, 9 e 10 de [specs/spec.md](spec.md).

### Entregável

- Operações administrativas consistentes.
- PDF atualizado sob solicitação.
- Aplicação do limite de dez campeonatos.

### Critérios de conclusão

- Estado, autorização e dependências são consistentes.
- PDF contém dados aprovados e pode ser gerado novamente.
- Nove campeonatos permitem o décimo.
- O limite bloqueia ou remove conforme decisão confirmada.

### Prompt de execução

```text
Implemente a tarefa “Ciclo administrativo, PDF e limite” neste repositório.

Fontes e contexto:
- Especificação: specs/spec.md, seções 4, 9 e 10.
- Instruções: leia AGENTS.md e README.md antes de editar.
- Dependências: decisões de correção, reabertura, escopo do limite e mecanismo de PDF.

O que construir:
- Encerramento, reabertura e remoção autorizada.
- Geração sob demanda de resumo em PDF.
- Controle do máximo de dez campeonatos.
- Remoção consistente de dependências e preservação do catálogo padrão.

Critérios de aceitação:
- Usuário não autorizado não altera o campeonato.
- PDF contém nome, participantes, escudos, resultados, estatísticas e colocações disponíveis.
- Regerar PDF reflete correções posteriores.
- Nove campeonatos permitem criar o décimo.
- Com dez ativos, bloqueia somente conforme a decisão aprovada.
- Com encerrado elegível, remove o mais antigo conforme o alcance aprovado.

Agentes e skills recomendados:
- Desenvolvimento - agente: desenvolvedor; skill: desenvolvimento-orientado-por-especificacao.
- Testes - agente: engenheiro-de-testes; skill: engenharia-de-testes.
- Revisão - agente: desenvolvedor em auto-revisão; skill: revisao-de-codigo.
- Documentação - agente: desenvolvedor; nenhuma skill adicional identificada.

Procedimento:
1. Confirme decisões humanas antes de implementar estados administrativos.
2. Implemente operações transacionais ou com reconciliação consistente.
3. Teste acesso, estados vazios, concorrência e integridade das dependências.
4. Pare diante de mecanismo de PDF ou alcance do limite não aprovado.
5. Execute verificações disponíveis e registre resultados reais.
6. Atualize documentação somente para comportamento confirmado.

Relato final:
- Liste arquivos alterados.
- Liste critérios atendidos.
- Liste testes e resultados reais.
- Liste achados de revisão.
- Liste documentação atualizada.
- Liste bloqueios restantes.
```

## Fase 6 - Verificação integrada e entrega

### Resultado esperado

Aplicação validada em fluxos críticos e pronta para publicação.

### Tarefas

1. Executar testes unitários, integração, ponta a ponta e negativos.
2. Validar interface móvel e desktop.
3. Validar build estático e publicação no GitHub Pages.
4. Revisar segurança, documentação e pendências restantes.

### Responsável e skills

- **Responsável:** agente `engenheiro-de-testes`, com revisão do agente `desenvolvedor`.
- **Skills:** `engenharia-de-testes`, `revisao-de-codigo` e `revisao-de-design-de-interface`.

### Dependências

- Todas as fases anteriores.

### Entregável

- Evidências de testes.
- Relato de revisão.
- Versão aprovada publicada.
- Lista final de bloqueios ou limitações.

### Critérios de conclusão

- Fluxos críticos passam.
- Operações protegidas negam usuários não autorizados.
- Build publicado corresponde à versão aprovada.
- Pendências não implementadas estão registradas.
- Nenhuma decisão humana foi presumida.

### Prompt de execução

```text
Implemente a tarefa “Verificação integrada e entrega” neste repositório.

Fontes e contexto:
- Especificação: specs/spec.md, seção 13 e critérios das seções anteriores.
- Instruções: leia AGENTS.md e README.md.
- Dependências: todas as fases anteriores concluídas.

O que verificar:
- Regras de competição, dados, autenticação, Storage e PDF.
- Permissões negativas e cenários extremos.
- Interface móvel e desktop.
- Build estático e publicação no GitHub Pages.
- Navegação, foco e acessibilidade básica.

Agentes e skills recomendados:
- Testes - agente: engenheiro-de-testes; skill: engenharia-de-testes.
- Revisão de código - agente: desenvolvedor em auto-revisão; skill: revisao-de-codigo.
- Revisão de interface - agente: designer-de-interface; skill: revisao-de-design-de-interface.
- Documentação - agente: desenvolvedor; nenhuma skill adicional identificada.

Procedimento:
1. Derive verificações dos critérios de aceitação.
2. Execute o menor conjunto específico primeiro e amplie quando necessário.
3. Não execute operações destrutivas em dados reais ou sistemas compartilhados.
4. Relate comandos, resultados reais, falhas confirmadas e áreas não cobertas.
5. Corrija defeitos aplicáveis ao escopo e registre os pendentes.
6. Atualize documentação e instruções de execução apenas quando existirem.

Relato final:
- Liste arquivos alterados.
- Liste critérios atendidos.
- Liste testes e resultados reais.
- Liste achados de revisão.
- Liste documentação atualizada.
- Liste bloqueios restantes.
```

## Próximo passo recomendado

Começar pela Fase 1 após confirmar:

- stack de frontend;
- domínio ou endereço GitHub Pages;
- mecanismo aprovado de banco, autenticação e PDF;
- limites gratuitos vigentes;
- estratégia de testes e build.
