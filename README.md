# Sous la vague : le carnet de surf

🌐 **En ligne :** <https://defi-national.onrender.com>

Une application web pour les surfeurs et usagers de l'océan : conditions des spots, carnet de sessions et signalements de pollution, avec un espace dédié aux associations.

## Fonctionnalités

- **Spots** : prévisions de vagues, vent, marée et température de l'eau pour des spots de la côte atlantique (Biarritz, Anglet, Guéthary, Hossegor, Seignosse, Lacanau, La Torche…), grâce aux données d'[Open-Meteo](https://open-meteo.com/).
- **Session** : enregistre une session en direct (chronomètre, activité : surf, longboard, bodyboard, kitesurf, windsurf, paddle, nage).
- **Carnet** : historique de tes sessions, avec signalements de pollution (déchets, mousse, hydrocarbures…) et de symptômes après la baignade (otite, gastro, irritations…).
- **Association** : vue d'ensemble des contributions et des signalements.
- Un mini-jeu caché : le **radeau** (le record est gardé dans le navigateur).

## Lancer en local

Aucune installation ni compilation : ce sont des fichiers statiques. Il suffit de les servir en HTTP, par exemple :

```bash
python -m http.server 8000
```

Puis ouvre <http://localhost:8000>.

## Structure

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page principale et navigation |
| `styles.css` | Styles |
| `data.js` | Listes de référence (spots, activités, pollutions…), modèle de prévisions, données de démo, règles d'XP |
| `store.js` | État de l'application et sauvegarde (`localStorage`) |
| `views-spots.js`, `views-session.js`, `views-carnet.js`, `views-assoc.js` | Les quatre écrans |
| `radeau.js` | Mini-jeu du radeau |
| `app.js` | Gestion des événements et démarrage (chargé en dernier) |
| `test-navigateur.js` | Script de test dans le navigateur |

## Données

Hébergée comme simple site statique, l'application enregistre tes données **uniquement dans ton navigateur** (`localStorage`). Le partage des contributions entre utilisateurs ne fonctionne que dans l'environnement Claude, qui fournit une base de données partagée.

## Hébergement (Render)

Le fichier `render.yaml` déclare un site statique : aucune commande de build, le dossier racine est publié tel quel.
