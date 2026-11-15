/**
 * Encart d'inscription facultative, deux fois dans le rapport : juste après le
 * résumé (« haut », mis en évidence) et à la fin (« bas »). Le formulaire est
 * dans la page ; seuls l'adresse et la ou les listes partent vers le service
 * d'e-mail, au clic sur le bouton d'envoi : rien du dossier ni du rapport. Le
 * rapport s'affiche dans le navigateur : les textes suivent l'heure de
 * l'ordinateur, et le rappel n'est plus proposé une fois envoyé.
 */
import { useId } from 'react';
import { INSCRIPTION, textesInscription } from '../../content/interface.fr';
import { FormulaireInscription } from './FormulaireInscription';

interface Proprietes {
  variante: 'haut' | 'bas';
  envoyee: boolean;
  onEnvoyee: () => void;
  maintenant?: Date;
}

export function Inscription({ variante, envoyee, onEnvoyee, maintenant = new Date() }: Proprietes) {
  const textes = textesInscription(maintenant);
  const idTitre = useId();
  return (
    <section className={`v-carte v-inscription v-inscription--${variante}`} aria-labelledby={idTitre}>
      <h3 className="v-sous-titre" id={idTitre}>
        {textes.titre}
      </h3>
      <p className="v-intro">{textes.texte}</p>
      <FormulaireInscription textes={textes} envoyee={envoyee} onEnvoyee={onEnvoyee} />
      <p className="v-inscription__independance">{INSCRIPTION.independance}</p>
    </section>
  );
}
