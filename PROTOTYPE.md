# Prototype de gestion de tâches

L’application tourne en local sur un laptop et s’ouvre dans le navigateur. Son interface épurée présente chaque tâche sous forme de bulle. La surface de la bulle indique son importance, sa position indique qui doit agir, et son contour signale une échéance proche. Le tableau est dimensionné pour environ quinze tâches actives au total, réparties librement entre *Working* et *Waiting*.

## Données d’une tâche

| Champ | Règle |
| --- | --- |
| Identifiant | Unique et stable pendant toute la vie de la tâche. |
| Titre | Obligatoire et visible dans la bulle. La fiche affiche le titre complet. |
| Description | Texte libre pouvant être accompagné d’une liste ordonnée d’étapes à cocher. Chaque étape possède son propre libellé et conserve son état coché ou décoché. |
| Importance | Entier de 0 à 100. La surface de la bulle augmente avec l’importance, avec une surface minimale permettant de lire et de saisir une tâche d’importance 0. |
| Création | Date et heure enregistrées à la création, conservées lors des modifications et déplacements. |
| Échéance | Date et heure facultatives, saisies et affichées à l’heure locale du laptop. Pour définir un intervalle valide, une échéance renseignée doit être postérieure à la création. |
| État | *Maybe / Evaluating*, *Active – Working*, *Active – Waiting* ou *Done*. |
| Couleur de base | Teinte pastel tirée au hasard à la création et modifiable dans le formulaire. La tâche conserve sa teinte lorsqu’elle change de zone. |

## Tableau et interactions

Les trois zones se lisent de gauche à droite.

1. **Maybe / Evaluating** accueille les idées et les tâches à évaluer. Le bouton « + » en haut à droite ouvre le formulaire de création. La tâche y apparaît avec un fond pastel.
2. **Active** comprend deux sous-zones. *Working* contient les tâches pour lesquelles l’utilisateur doit agir. *Waiting* contient celles qui attendent l’action d’un tiers. Dans les deux, le fond reprend la teinte de base avec une saturation plus élevée.
3. **Done** rassemble les tâches terminées. Une fois repliée, la zone affiche un bandeau avec le nombre de tâches et accepte toujours les dépôts.

Les bulles oscillent lentement autour d’emplacements espacés à l’intérieur de leur zone. Le mouvement se suspend au survol, à la prise de focus et pendant la manipulation. Si une zone est trop remplie, elle devient défilable pour garder chaque bulle accessible.

Un clic ouvre une fiche modale permettant de modifier la tâche, d’ajouter ou de cocher des étapes et de changer son état. Un déplacement du pointeur de quelques pixels avec le bouton enfoncé amorce le glisser-déposer. Tous les passages entre les quatre états sont autorisés, y compris la réouverture d’une tâche terminée. Cocher la dernière étape laisse à l’utilisateur le choix du moment où il passe la tâche en *Done*.

Chaque changement d’état réussi produit un son court et sec. **Toute entrée dans Done déclenche aussi une célébration**, quel que soit l’état de départ et que le changement ait été effectué par dépôt ou depuis la fiche. Un bref feu d’artifice et des applaudissements accompagnent un message invitant à savourer la réussite, par exemple « Prends un instant pour apprécier ce que tu viens d’accomplir. » Rouvrir puis terminer à nouveau une tâche déclenche une nouvelle célébration. Un dépôt annulé ou dans la zone de départ reste silencieux.

Une commande permet de couper tous les sons. Si la réduction des animations est activée sur le laptop, les bulles restent immobiles et la célébration conserve son message avec un visuel fixe.

## Échéance et ancienneté

Pour chaque tâche ouverte ayant une échéance, l’application calcule le pourcentage de temps restant sur la durée totale prévue depuis la création.

`pourcentage restant = 100 × (échéance − maintenant) / (échéance − création)`

La comparaison utilise les dates et heures exactes, avant tout arrondi. L’indicateur se met à jour pendant que le tableau est ouvert et après une modification de l’échéance.

| Situation | Affichage |
| --- | --- |
| Plus de 10 % du temps restant | Contour neutre. |
| Entre 10 % inclus et l’échéance | Le contour devient de plus en plus rouge. Un libellé indique le temps restant. |
| Échéance atteinte ou dépassée | Contour rouge avec le libellé « à échéance », puis « en retard » une fois l’heure dépassée. |
| Échéance absente | Seule l’ancienneté renseigne sur le temps écoulé. |
| Tâche terminée | Les alertes d’échéance s’arrêtent. Elles sont recalculées si la tâche est rouverte. |

Par exemple, une tâche créée à 9 h et due à 19 h entre en alerte à 18 h précises. Le passage de *Working* à *Waiting* conserve ce seuil. L’ancienneté se lit séparément sur la bulle en jours écoulés depuis la création, par exemple « 30 j ». Cet indicateur permet de repérer une idée ancienne même sans échéance.

## Implémentation technique proposée

- **React, TypeScript et Vite** pour une application web locale, également disponible dans le fichier autonome `Orbite.html`. Les tâches sont enregistrées explicitement dans un fichier JSON ; aucun service distant ni base de données n’est nécessaire.
- **HTML et CSS** pour le tableau, les bulles et leur animation. Chaque bulle est un bouton accessible au clavier. La fiche permet d’effectuer les mêmes changements d’état que le glisser-déposer. À sa fermeture, le focus revient à la tâche ou au bandeau *Done* si la tâche y est masquée.
- **Événements de pointeur** pour gérer le clic et le déplacement au trackpad ou à la souris. La fiche et le dépôt utilisent la même fonction de changement d’état pour déclencher les mêmes effets une seule fois.
- **Calculs séparés de l’affichage** pour déduire la surface, l’ancienneté et l’alerte à partir des données de la tâche et de l’heure courante. Cela permet de vérifier les seuils avec une heure fixe.

## Essai sur le laptop

### Enregistrement des tâches

Lancer l’application avec `Lancer Orbite.command`. Le lanceur démarre un service Python local sur `127.0.0.1:48173` puis ouvre la fenêtre dédiée Chrome. Python 3 est nécessaire. Le service reste disponible après la fermeture de la fenêtre et est réutilisé au prochain lancement.

Au démarrage, Orbite charge automatiquement `Orbite-tasks.json` dans le dossier de l’application. Si le fichier est absent, un tableau vide est créé. Chaque modification de tâche est enregistrée automatiquement (environ une demi-seconde après la modification). Le pied de page indique la progression. Les boutons Open, Save et Save as ont été retirés.

Les écritures remplacent le fichier de façon atomique ; la version précédente est conservée dans `Orbite-tasks.json.bak`. Les écritures sont sérialisées et un conflit avec une autre fenêtre ou une modification externe bloque la sauvegarde pour éviter de l’écraser. Une erreur de lecture ne remplace jamais le fichier par un tableau vide. Une erreur de sauvegarde est affichée et les tentatives reprennent automatiquement. Fermer pendant une sauvegarde non terminée déclenche un avertissement.

Tous les champs des tâches sont enregistrés ; les positions des bulles et les préférences d’affichage restent propres à la session. Ouvrir directement `Orbite.html` affiche une invitation à utiliser le lanceur.

### Vérifications

`npm test` vérifie le format JSON et les données invalides (Node 22.6 ou supérieur). `npm run build:portable` vérifie TypeScript et régénère `Orbite.html`.

Préparer un jeu de démonstration avec environ quinze tâches actives, une idée ancienne sans échéance, une tâche proche du seuil de 10 % et une tâche en retard. Vérifier qu’on peut repérer la prochaine action en quelques secondes et saisir sa bulle du premier coup. Essayer ensuite de déposer une tâche *Maybe* sur *Done* repliée, de la rouvrir depuis sa fiche et de la terminer à nouveau. Le compteur, les étapes cochées et la célébration doivent suivre chacun de ces gestes de façon cohérente.
