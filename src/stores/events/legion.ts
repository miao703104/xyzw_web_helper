import type { EVM, XyzwSession } from ".";
import { gameLogger } from "@/utils/logger";

export const LegionPlugin = ({ onSome }: EVM) => {
  onSome(
    [
      "legion_getinfo",
      "legion_getinforesp",
      "legion_getinfor",
      "legion_getinforresp",
    ],
    (data: XyzwSession) => {
      gameLogger.verbose(`收到军团信息事件: ${data.tokenId}`, data);
      const { body } = data;
      if (!body) {
        gameLogger.debug("军团信息响应为空");
        return;
      }
      data.gameData.value.legionInfo = body;
      data.gameData.value.lastUpdated = new Date().toISOString();
    },
  );

  // 俱乐部申请列表响应
  onSome(["legion_applylistresp"], (data: XyzwSession) => {
    gameLogger.debug(`收到俱乐部申请列表响应: ${data.tokenId}`, data.body);
  });

  // 科技研究/重置的确认包：应用阵容时是按节奏批量发出、最后统一校验，
  // 不逐条 await，所以要在这里认领，否则每条都会刷一行「收到未处理事件」
  onSome(["legion_researchresp"], (data: XyzwSession) => {
    gameLogger.debug(`收到俱乐部科技同步包: ${data.tokenId}`, data.body);
  });
};
