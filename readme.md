#  N'oubliez Pas Les Paroles - Le Jeu

<p align="center">
  <img src="https://img.shields.io/badge/Status-En%20D%C3%A9veloppement-orange" alt="Status">
  <img src="https://img.shields.io/badge/Licence-Non--Commercial-blue" alt="Licence">
</p>

---

##  À propos du projet

Bienvenue sur le dépôt du projet **N'oubliez Pas Les Paroles - Le Jeu** ! 
Ce site a été développé dans un but purement pédagogique, dans le cadre de mon apprentissage. Il n'a aucune vocation commerciale.

>  **Note aux ayants droit :** Ce projet est un hommage à l'émission et un exercice technique. S'il vous plaît, ne tapez pas trop fort !  Si la présence de ce projet pose le moindre problème, je suis entièrement disponible pour en discuter tranquillement et faire les modifications nécessaires.

---

##  Le But du Jeu

Tout comme dans la célèbre émission de télévision, le principe est simple : **retrouvez et devinez les paroles masquées** d'une chanson pour accumuler des points et tester vos connaissances musicales !

---

##  Liens utiles

* **Démonstration en ligne :** [ Jouer au jeu](https://nolp-jeu.fr/)
* **Dépôt GitHub :** [ Code Source](https://github.com/Damonsas/NOPLP-Game)

---

##  Technologies utilisées

* **Frontend :** HTML5, SCCSS, TypeScript
* **Backend :** Go
* **Déploiement :** Render, VPS

---

##  Comment lancer le projet en local

1. **Cloner le dépôt :**
   ```bash
   git clone https://github.com/Damonsas/NOPLP-Game.git
   ```

## Aperçus musicaux

Les aperçus du mode Duel utilisent le catalogue de [Jamendo](https://www.jamendo.com/), séparé des MP3 instrumentaux utilisés pendant les manches. Pour les activer :

1. Créez une application sur le [portail développeur Jamendo](https://devportal.jamendo.com/) et récupérez son `client_id`.
2. Définissez `JAMENDO_CLIENT_ID` dans votre fichier `.env` local ou dans les variables d'environnement de l'hébergeur.

L'API Jamendo est gratuite pour un usage non commercial. Les aperçus affichent l'artiste, le lien vers le morceau et sa licence Creative Commons. Vérifiez la licence de chaque morceau et les conditions Jamendo avant tout changement d'usage.
