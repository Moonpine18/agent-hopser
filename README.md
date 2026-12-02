# agent-hopser

Eine Mod für Claude Code: Für jeden arbeitenden Subagenten hüpft ein kleines Claude-Männchen über der Eingabezeile, in verschiedenen Farben und mit unterschiedlichem Zubehör. Ist ein Agent fertig, jubelt sein Männchen kurz. Schlägt er fehl, wird es grau. Danach verschwindet es. Unter der Aufgabe steht, mit welchem Modell der Agent läuft (Haiku, Sonnet, Opus oder Fable).

## Installation

Am Prompt einer Terminal-Session:

```
/plugin install agent-hopser --marketplace Moonpine18/agent-hopser
```

Aus einer Shell:

```
claude plugin install agent-hopser --marketplace Moonpine18/agent-hopser
```

In der Desktop-App, in der `/plugin` nicht läuft: auf **+** neben dem Eingabefeld klicken, dann **Plugins**, **Add marketplace** mit `Moonpine18/agent-hopser`, dann **Add plugin**.

## Befehle

| Befehl | Wirkung |
|---|---|
| `/maennchen` | Demo mit fünf Männchen |
| `/maennchen aus` | Männchen ausblenden |
| `/maennchen an` | wieder einblenden |

Die Mod nutzt die Function Hooks von Claude Code. Diese API ist noch im Early Access und kann sich zwischen Versionen ändern.
