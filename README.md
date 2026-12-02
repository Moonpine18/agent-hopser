# agent-hopser

Eine Mod für Claude Code: Für jeden arbeitenden Subagenten tobt ein kleines Claude-Männchen über der Eingabezeile, in verschiedenen Farben und mit unterschiedlichem Zubehör. Unter jedem stehen die Aufgabe und das Modell, mit dem der Agent läuft (Haiku, Sonnet, Opus oder Fable).

## Die Spielwiese

In der Desktop-App, in VS Code und auf dem Handy laufen die Männchen über eine Wiese in Pixeloptik:

- Die Wiese richtet sich nach der Breite des Chats. Bis zu 12 Männchen haben Platz, weitere erscheinen als „+n“.
- Neue Agenten fallen von oben herein und laufen auf ihrem Stück Wiese hin und her.
- Unter jedem steht fest ein Schild mit bis zu zwei Zeilen Aufgabe und dem Modell.
- Wer mit der Maus auf ein Männchen oder sein Schild zeigt, bekommt eine Karte mit der ganzen Beschreibung, dem Modell, der Agentenart und dem Status. Spätestens nach 20 Sekunden blendet sie sich aus. In VS Code gibt es kein Mouse-over.
- Jedes vierte Männchen hüpft auf einem Trampolin und macht ab und zu einen Salto.
- Fertige jubeln mit Konfetti, gescheiterte werden grau und bekommen eine Regenwolke. Danach verschwinden sie.
- Der Himmel richtet sich nach der Uhrzeit: von 7 bis 17 Uhr Tag, am frühen Morgen und bis 19 Uhr Dämmerung, danach Nacht mit Mond, Sternen und Glühwürmchen.

Im Terminal erscheinen die Männchen als einfache Textfiguren ohne Wiese.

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
| `/maennchen wiese` | Spielwiese (Standard in jeder neuen Session) |
| `/maennchen klein` | kleine Reihe ohne Kulisse |
| `/maennchen aus` | Männchen ausblenden |
| `/maennchen an` | wieder einblenden |

Die Mod nutzt die Function Hooks von Claude Code. Diese API ist noch im Early Access und kann sich zwischen Versionen ändern.
