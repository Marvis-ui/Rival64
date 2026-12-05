package app.rival64.nativeboard;
import android.app.*;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.view.*;
import android.widget.*;
import android.webkit.WebView;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class BoardActivity extends Activity {
 private WebView runtime;
 private TextView status;
 private final Button[] cells=new Button[64];
 private String script(String name)throws IOException{
  try(BufferedReader in=new BufferedReader(new InputStreamReader(getAssets().open(name),StandardCharsets.UTF_8))){
   StringBuilder out=new StringBuilder();String line;
   while((line=in.readLine())!=null)out.append(line).append('\n');
   return out.toString();
  }
 }
 private Button button(String title,Runnable run){
  Button b=new Button(this);b.setText(title);b.setPadding(0,0,0,0);b.setOnClickListener(v->run.run());return b;
 }
 public void onCreate(Bundle saved){
  super.onCreate(saved);
  ScrollView scroll=new ScrollView(this);LinearLayout stack=new LinearLayout(this);stack.setOrientation(LinearLayout.VERTICAL);
  stack.setOnApplyWindowInsetsListener((v,insets)->{v.setPadding(0,insets.getSystemWindowInsetTop(),0,insets.getSystemWindowInsetBottom());return insets;});
  scroll.addView(stack);setContentView(scroll);
  status=new TextView(this);status.setTextSize(23);status.setPadding(16,24,16,24);stack.addView(status);
  int size=Math.min(getResources().getDisplayMetrics().widthPixels,720*getResources().getDisplayMetrics().densityDpi/160)/8;
  GridLayout grid=new GridLayout(this);grid.setColumnCount(8);stack.addView(grid);
  for(int i=0;i<64;i++){
   final int index=i;Button b=button("",()->play(Integer.toString(index)));cells[i]=b;
   b.setTextColor(0xff101010);b.setTextSize(0,size*.62f);b.setMinWidth(0);b.setMinHeight(0);
   grid.addView(b,new ViewGroup.LayoutParams(size,size));
  }
  for(String action:new String[]{"undo","flip","new"})stack.addView(button(action.equals("new")?"New game":action,()->play(JSONObject.quote(action))));
  stack.addView(button("Play online",()->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://rival64.vercel.app/")))));
  runtime=new WebView(this);runtime.getSettings().setJavaScriptEnabled(true);runtime.getSettings().setBlockNetworkLoads(true);
  try{runtime.evaluateJavascript(script("chess.js")+"\n"+script("board.js")+"\nnativeMove('new')",this::render);}
  catch(IOException e){status.setText("Offline rules unavailable");}
 }
 private void play(String arg){runtime.evaluateJavascript("nativeMove("+arg+")",this::render);}
 private void render(String result){
  try{
   JSONObject state=new JSONObject(new JSONTokener(result).nextValue().toString());status.setText(state.getString("status"));
   for(int i=0;i<64;i++){
    JSONObject c=state.getJSONArray("cells").getJSONObject(i);String piece=c.getString("piece");boolean target=c.getBoolean("target");
    cells[i].setText(target&&piece.isEmpty()?"•":piece);cells[i].setContentDescription(c.getString("square")+" "+piece);
    cells[i].setBackgroundColor(c.getBoolean("active")?0xffff996c:target?0xff88d8b0:(i/8+i%8)%2==0?0xffeef3f5:0xff86aabc);
   }
   if(state.getBoolean("promotion"))new AlertDialog.Builder(this).setTitle("Promote").setItems(new String[]{"Queen","Rook","Bishop","Knight"},(d,i)->play(JSONObject.quote("qrbn".substring(i,i+1)))).setOnCancelListener(d->play("'cancel'")).show();
  }catch(Exception e){status.setText("Unable to display board");}
 }
 protected void onDestroy(){if(runtime!=null)runtime.destroy();super.onDestroy();}
}