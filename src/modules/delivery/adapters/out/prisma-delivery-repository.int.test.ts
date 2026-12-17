import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { DEFAULT_DELIVERY_OPTIONS } from "../../application/delivery";
import { PrismaDeliveryRepository } from "./prisma-delivery-repository";

describe("PrismaDeliveryRepository options against PostgreSQL", () => {
  const repository = new PrismaDeliveryRepository(prisma);
  beforeEach(() => prisma.deliveryOptions.deleteMany());
  afterAll(async () => {
    await prisma.deliveryOptions.deleteMany();
    await prisma.$disconnect();
  });

  it("returns the defaults when nothing is stored", async () => {
    expect(await repository.options()).toEqual(DEFAULT_DELIVERY_OPTIONS);
  });

  it("[FO-06.1] stores and reads back the delivery reminder of the cart with the other options", async () => {
    const options = { ...DEFAULT_DELIVERY_OPTIONS, cartReassurance: "Livraison 24 h à Yaoundé." };

    await repository.saveOptions(options, "user-1");
    await repository.saveOptions({ ...options, cartReassurance: "Retrait gratuit en boutique." }, "user-2");

    expect(await repository.options()).toEqual({ ...options, cartReassurance: "Retrait gratuit en boutique." });
    expect((await prisma.deliveryOptions.findUniqueOrThrow({ where: { id: "default" } })).updatedBy).toBe("user-2");
  });
});
