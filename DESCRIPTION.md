Je voudrais créer une application de gestion de taches.


Modèle de donnees :
    - Une tache est définie par 1/ Un titre 2/ Un Descriptif qui peut contenir un ensemble de points 3/ Une importance (0-100)
    - Une tache a une date de création (date à laquelle la tache est crée)
    - Optionellement, la tache peut avoir une deadline (date, heure)
    - Une tache peut etre dans un état : 
        1- Maybe / Evaluating
        2- Active - Working (c'est à l'utilisateur de faire des actions) 
        3- Active - Waiting (En attente d'actions par d'autres entités)
        4- Done 


Interface graphique : 
    - Style épuré
    - chaque tache est représentée par une bulle, qui contient le titre de la tache
    - la grosseur de la bulle est representative de l'importance (0-100)
    - plus la tache est proche de la deadline, plus la bulle est rouge
    - plus la tache est vieille, plus elle est rouge 
    - dans l'état 1 (Maybe/Evaluating), la couleur de la tache est pastel et choisie au hasard, modifiable lors de la création de la tache
    - dans l'état 2 (Active) la couleur reste la meme mais n'est plus pastel (couleur plus "chaude")
    - quand on clique sur la tache une pop-pup apparait avec les détails de la tache, et permet de la modifier
    - l'écran est séparé en 3 zones : 
        - Zone1 : Maybe/Evaluating
        cette zone contient un signe "+" en haut à droite qui permet de créer une nouvelle tache
        - Zone 2, qui est elle-meme divisée en 2 sous-zones : 
            Zone2.1 : Active-Working et Zone2.2 : Active-Watining
        - Zone 3 : Done
    - Les 3 Zones sont disposées de Gauche à droite, et la Zone3 peut-etre "fermée" (au lieu de voir les taches qu'elle contient on voit juste un placeholder)
    - On peut faire passer une tache d'une zone (ou une sous-zone) à l'autre avec un drag'n'drop
    - Quand on fait passe une tache d'une zone à l'autre, l'application emet un petit bruit court et sec
    - Quand on fait passer une tache de la Zone 2 à 3 il y a une petite animation de feu d'artifice avec des applaudissements, et un message inspirant nous invitant à contempler le succés
    - Les bulles "flottent", c'est à dire qu'elles bougent lentement à l'intérieur des zones ou sous-zone

Aspect techniques :
    - c'est pour l'instant un prototypage de l'interface utilisateur, donc toutes les données sont stockées en mémoire, pas besoin de sauvegarde des taches ou de base de données
    - pour l'instant je voudrais une version qui tourne en local sur le laptop



