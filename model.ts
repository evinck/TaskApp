export type Status = 'maybe' | 'working' | 'waiting' | 'done'

export interface Task {
  id: string
  title: string
  description: string
  steps: { id: string; label: string; done: boolean }[]
  importance: number
  createdAt: number
  deadline: number | null
  status: Status
  color: string
}

export const palette = ['#baaddf', '#a5cfbc', '#e6bda9', '#a9c8df', '#e3d39a', '#d8b4ca']

const hour = 60 * 60 * 1000
const day = 24 * hour

export function age(task: Task, now: number): string {
  return `${Math.max(0, Math.floor((now - task.createdAt) / day))} j`
}

export function diameter(importance: number): number {
  // Interpolate area so equal changes in importance add the same visible area.
  const fraction = Math.min(100, Math.max(0, importance)) / 100
  return Math.sqrt(72 ** 2 + fraction * (132 ** 2 - 72 ** 2))
}

export function urgency(task: Task, now: number): { level: number; label: string } {
  if (task.status === 'done' || task.deadline === null || task.deadline <= task.createdAt) {
    return { level: 0, label: '' }
  }
  const remaining = task.deadline - now
  if (remaining <= 0) {
    return { level: 1, label: remaining === 0 ? 'à échéance' : 'en retard' }
  }
  const interval = task.deadline - task.createdAt
  if (remaining * 10 > interval) return { level: 0, label: '' }

  const level = 1 - 0.7 * (remaining * 10 / interval)
  if (remaining >= day) return { level, label: `dans ${Math.ceil(remaining / day)} j` }
  if (remaining >= hour) return { level, label: `dans ${Math.ceil(remaining / hour)} h` }
  return { level, label: `dans ${Math.ceil(remaining / 60000)} min` }
}

interface Example {
  title: string
  description: string
  importance: number
  color: number
  daysOld: number
  hoursLeft?: number
  steps?: string[]
}

const examples: Record<Status, Example[]> = {
  maybe: [
    { title: 'Carnet de studio', description: 'Imaginer un carnet pour partager les coulisses du studio.', importance: 78, color: 0, daysOld: 30 },
    { title: 'Série d’affiches', description: 'Explorer un format d’affiche pour les rencontres du jeudi.', importance: 45, color: 1, daysOld: 6 },
    { title: 'Atelier couleur', description: 'Préparer une idée d’atelier sur les accords de couleurs.', importance: 55, color: 2, daysOld: 3 },
    { title: 'Veille typo', description: 'Rassembler des caractères à essayer sur les prochains projets.', importance: 14, color: 3, daysOld: 1 },
  ],
  working: [
    { title: 'Identité visuelle', description: 'Développer la piste retenue pour la nouvelle identité du studio.', importance: 96, color: 0, daysOld: 8, steps: ['Réunir les références', 'Décliner le logotype', 'Préparer la présentation'] },
    { title: 'Maquette web', description: 'Finaliser la maquette de la page d’accueil avant la revue.', importance: 84, color: 1, daysOld: 0.375, hoursLeft: 1 },
    { title: 'Palette été', description: 'Sélectionner les accords pour la collection d’été.', importance: 35, color: 4, daysOld: 3 },
    { title: 'Planche photo', description: 'Choisir les images à montrer à la direction artistique.', importance: 51, color: 3, daysOld: 4, hoursLeft: 72 },
    { title: 'Texte d’accueil', description: 'Rédiger les deux paragraphes de la page d’accueil.', importance: 41, color: 2, daysOld: 2 },
    { title: 'Pictos', description: 'Dessiner les pictogrammes des rubriques du site.', importance: 16, color: 5, daysOld: 1 },
    { title: 'Tests papier', description: 'Comparer les épreuves sur trois papiers différents.', importance: 24, color: 1, daysOld: 2 },
    { title: 'Guide de style', description: 'Documenter les usages du logo, des couleurs et des caractères.', importance: 73, color: 0, daysOld: 6 },
  ],
  waiting: [
    { title: 'Retour client', description: 'Attendre les retours sur la présentation et relancer le contact.', importance: 81, color: 2, daysOld: 5, hoursLeft: -4, steps: ['Envoyer la présentation', 'Recueillir les retours'] },
    { title: 'Devis imprimeur', description: 'Recevoir le chiffrage pour les cartes de visite.', importance: 60, color: 4, daysOld: 4, hoursLeft: 48 },
    { title: 'Photos produit', description: 'Attendre les visuels en haute résolution du photographe.', importance: 66, color: 3, daysOld: 3 },
    { title: 'Accord typo', description: 'Recevoir la validation de la licence de la fonderie.', importance: 25, color: 0, daysOld: 2 },
    { title: 'Brief édito', description: 'Obtenir les précisions de l’équipe éditoriale.', importance: 33, color: 5, daysOld: 1 },
    { title: 'Échantillons', description: 'Réceptionner le nuancier et les échantillons de papier.', importance: 43, color: 1, daysOld: 4 },
    { title: 'Bon à tirer', description: 'Attendre le bon à tirer signé avant impression.', importance: 57, color: 2, daysOld: 2 },
  ],
  done: [
    { title: 'Brief créatif', description: 'Cadrer le projet avec l’équipe.', importance: 56, color: 1, daysOld: 10, steps: ['Poser les objectifs', 'Valider le périmètre'] },
    { title: 'Moodboard', description: 'Présenter les références graphiques retenues.', importance: 38, color: 5, daysOld: 7 },
  ],
}

export function makeDemo(now: number): Task[] {
  return (Object.keys(examples) as Status[]).flatMap(status =>
    examples[status].map((example, index) => {
      const id = `demo-${status}-${index + 1}`
      return {
        id,
        title: example.title,
        description: example.description,
        steps: (example.steps ?? []).map((label, stepIndex) => ({
          id: `${id}-step-${stepIndex}`,
          label,
          done: status === 'done' || stepIndex === 0,
        })),
        importance: example.importance,
        createdAt: now - example.daysOld * day,
        deadline: example.hoursLeft === undefined ? null : now + example.hoursLeft * hour,
        status,
        color: palette[example.color],
      }
    }),
  )
}
