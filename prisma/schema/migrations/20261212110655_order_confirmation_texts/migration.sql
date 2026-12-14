-- AlterTable
ALTER TABLE "DeliveryOptions" ADD COLUMN     "confirmationLabel" TEXT NOT NULL DEFAULT 'Je confirme ma commande',
ADD COLUMN     "confirmationText" TEXT NOT NULL DEFAULT 'Votre commande sera transmise au manager, qui vous recontactera sous peu.',
ADD COLUMN     "confirmationTitle" TEXT NOT NULL DEFAULT 'Confirmer votre commande';
