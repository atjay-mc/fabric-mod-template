package dev.__PKG__.test;

import dev.__PKG__.__CLASS__;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.gametest.framework.GameTestHelper;

/** Headless game tests (npm test). */
public class __CLASS__GameTests {
	@GameTest(maxTicks = 20)
	public void modIsLoaded(GameTestHelper h) {
		h.assertTrue(FabricLoader.getInstance().isModLoaded(__CLASS__.MOD_ID), "the mod is loaded");
		h.succeed();
	}
}
