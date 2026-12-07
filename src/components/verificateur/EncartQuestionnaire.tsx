/**
 * Encart du questionnaire sur l'oral, sous l'encart d'inscription du haut : une phrase
 * en lien vers /questionnaire/?src=rapport. Le lien s'ouvre dans un nouvel onglet,
 * car le rapport n'existe que dans celui-ci. Le rapport s'affiche dans le navigateur :
 * l'encart suit l'heure de l'ordinateur et disparaît après la date de fin, ou si
 * l'adresse du questionnaire est vide. Non imprimé.
 */
import { cheminQuestionnaire, QUESTIONNAIRE } from '../../content/questionnaire.fr';
import { SITE } from '../../content/site';
import { questionnaireOuvert } from '../questionnaire/lien';

interface Proprietes {
  url?: string;
  maintenant?: Date;
}

export function EncartQuestionnaire({ url = SITE.questionnaire.url, maintenant = new Date() }: Proprietes) {
  if (!questionnaireOuvert(url, SITE.questionnaire.finLe, maintenant)) return null;
  return (
    <aside className="v-carte v-questionnaire" aria-label={QUESTIONNAIRE.nom}>
      <p className="v-questionnaire__texte">
        <a href={cheminQuestionnaire('rapport')} target="_blank" rel="noopener">
          {QUESTIONNAIRE.encart}
          <span className="v-visuellement-cache"> {QUESTIONNAIRE.nouvelOnglet}</span>
        </a>
      </p>
    </aside>
  );
}
